import fs from "fs-extra";
import { platform, tmpdir } from "os";
import path from "path";
import { LocalSettings, ModuleAliases, RuntimeReceipt } from "$/lib/types.js";
import ps from "child_process";
import https from "https";
import admzip from "adm-zip";
import * as plist from "plist";
import * as core from "@actions/core";
import { fetchReleasesFeed } from "@bscotch/gamemaker-releases";

export class IgorSetup {
  igorExecutable = "";
  userName = "tempUser";
  bootstrapperDir = path.resolve("bootstrapper");
  runtimeDir = path.resolve("runtimes");
  workingDir = path.resolve("gm-sandbox");
  userDir = "";
  targetRuntimeDir = "";
  targetModules: ModuleAliases[] = [];

  constructor(
    private readonly accessKey: string,
    private readonly targetRuntime: string,
    private readonly localSettingsFile?: string,
    private readonly devicesSettingsFile?: string
  ) {
    fs.ensureDirSync(this.cacheDir);
    fs.ensureDirSync(this.tempDir);
    fs.ensureDirSync(this.workingDir);
    this.userDir = path.join(this.workingDir, "gm-user", this.userName);
    fs.ensureDirSync(this.userDir);
    this.populateUserDir();
  }

  get workingDirDevices() {
    return path.join(this.userDir, "devices.json");
  }

  get workingDirLocalSettings() {
    return path.join(this.userDir, "local_settings.json");
  }

  get cacheDir() {
    return path.join(this.workingDir, "gm-cache");
  }

  get tempDir() {
    return path.join(this.workingDir, "gm-temp");
  }

  static async getRuntimeBasedOnYyp(yypPath: string) {
    if (!fs.existsSync(yypPath)) {
      throw new Error(`YYP file does not exist: ${yypPath}`);
    }
    const yypContent = fs.readFileSync(yypPath).toString();
    const regex = /"IDEVersion":\s*"(\d+\.\d+\.\d+\.\d+)"/;
    const match = yypContent.match(regex);
    let ideVersion;
    if (match) {
      ideVersion = match[1];
    } else {
      throw new Error("Could not find the `IDEVersion` key in the yyp file.");
    }
    const { releases } = await fetchReleasesFeed();
    const release = releases.find((r) => r.version == ideVersion);
    const matchingRuntimeVersion = release?.runtime.version as string;
    return matchingRuntimeVersion;
  }

  async ensureIgorBootStrapperBasedOnOs() {
    let igorExecutable = "Igor";
    const runnerPlatform = process.env.IGOR_PLATFORM || platform();
    const runnerArch = process.env.IGOR_ARCH || process.arch;
    let igorExtractionPlatform;
    let igorPlatform;
    switch (runnerPlatform) {
      case "win32":
        igorPlatform = "win";
        igorExecutable += ".exe";
        igorExtractionPlatform = "windows";
        break;
      case "darwin":
        igorPlatform = "osx";
        igorExtractionPlatform = igorPlatform;
        break;
      case "linux":
        igorPlatform = "linux";
        igorExtractionPlatform = igorPlatform;
        break;
      default:
        throw new Error("Unsupported platform!");
    }

    let igorArch;
    switch (runnerArch) {
      case "x64":
        igorArch = "x64";
        break;
      case "arm64":
        igorArch = "arm64";
        break;
      default:
        throw new Error("Unsupported architecture!");
    }

    const igorExecutableFullPath = path.resolve(
      path.join(
        this.bootstrapperDir,
        igorExtractionPlatform,
        igorArch,
        igorExecutable
      )
    );
    core.info(
      `Igor executable full path: ${igorExecutableFullPath} (${runnerPlatform}, ${runnerArch})`
    );
    const igorExecutableLegacyFullPath = path.resolve(
      path.join(this.bootstrapperDir, igorExecutable)
    );
    core.info(
      `Igor executable legacy full path: ${igorExecutableLegacyFullPath} (${runnerPlatform}, ${runnerArch})`
    );
    let igorExecutableFullPathExists = fs.existsSync(igorExecutableFullPath);
    let igorExecutableLegacyFullPathExists = fs.existsSync(
      igorExecutableLegacyFullPath
    );

    if (!igorExecutableFullPathExists && !igorExecutableLegacyFullPathExists) {
      const bootstrapperDir = this.bootstrapperDir;
      const igorUrl = `https://gms.yoyogames.com/igor_${igorPlatform}-${igorArch}.zip`;
      const extraction = new Promise((resolve, reject) => {
        const tempDir = fs.mkdtempSync(path.join(tmpdir(), "gms2-"));
        const igorZipPath = path.join(tempDir, "igor.zip");
        const file = fs.createWriteStream(igorZipPath);
        https.get(igorUrl, function (response) {
          if (response.statusCode === 200) {
            response.pipe(file);
            file.on("finish", function () {
              const zip = new admzip(igorZipPath);
              zip.extractAllTo(bootstrapperDir, true);
              core.info(`Igor bootstrapper extracted to: ${bootstrapperDir}`);
              resolve(igorExecutableFullPath);
            });
          } else {
            throw new Error(
              `GameMaker boot strapper server responded with ${response.statusCode}`
            );
          }
        });
      });
      await extraction;
    } else {
      if (igorExecutableFullPathExists) {
        core.info(
          `Igor bootstrapper already exists at: ${igorExecutableFullPath}`
        );
      } else if (igorExecutableLegacyFullPathExists) {
        core.info(
          `Igor bootstrapper already exists at: ${igorExecutableLegacyFullPath}`
        );
      }
    }
    igorExecutableFullPathExists = fs.existsSync(igorExecutableFullPath);
    igorExecutableLegacyFullPathExists = fs.existsSync(
      igorExecutableLegacyFullPath
    );
    if (igorExecutableLegacyFullPathExists) {
      this.igorExecutable = igorExecutableLegacyFullPath;
    }
    if (igorExecutableFullPathExists) {
      this.igorExecutable = igorExecutableFullPath;
    }
    fs.chmodSync(this.igorExecutable, 0o777);
    return this.igorExecutable;
  }

  async getIgorLicense() {
    // Get the license file
    const tempUserDir = this.userDir;
    let licenseFileDir = path.join(tempUserDir, "licence.plist");
    let needNewLicense = false;

    if (fs.existsSync(licenseFileDir)) {
      core.info(`Found existing license file at: ${licenseFileDir}`);
      if (this.licenseIsStillValid(licenseFileDir)) {
        core.info(`Existing license file is still valid.`);
      } else {
        core.info(`Existing license file is expired.`);
        needNewLicense = true;
      }
    } else {
      core.info(`License file does not exist.`);
      needNewLicense = true;
    }

    if (needNewLicense) {
      await this.getNewLicense(licenseFileDir);
    }
    return needNewLicense;
  }

  async getNewLicense(licenseFileDir: string) {
    core.info("Getting new license from Igor...");

    const fetchLicenseArgs = [
      "runtime",
      "FetchLicense",
      `-ak=${this.accessKey}`,
      `-of=${licenseFileDir}`
    ];

    console.log(this.igorExecutable);
    console.log(fetchLicenseArgs.join("\n"));
    console.log([this.igorExecutable, fetchLicenseArgs.join(" ")].join(" "));

    ps.spawnSync(this.igorExecutable, fetchLicenseArgs, {
      stdio: "inherit",
      cwd: path.dirname(this.igorExecutable)
    });
  }

  licenseIsStillValid(licenseFileDir: string) {
    if (!fs.existsSync(licenseFileDir)) {
      throw new Error("Failed to fetch license file from Igor!");
    } else {
      const licenseFile = fs.readFileSync(licenseFileDir, "utf-8");
      const licenseFileContent = plist.parse(licenseFile) as any;
      const expiryDate = licenseFileContent.expiry_date;
      if (!expiryDate) {
        return true;
      } else {
        //Format is like "2026-06-27 23:59:59 UTC"
        const expiryDateObj = new Date(expiryDate);
        const now = new Date();
        return expiryDateObj > now;
      }
    }
  }

  getDefaultModulesIfNull(modules?: ModuleAliases[]) {
    if (!modules || modules.length === 0) {
      switch (platform()) {
        case "win32":
          modules = ["windows"];
          break;
        case "darwin":
          modules = ["ios"];
          break;
        case "linux":
          modules = ["android"];
          break;
        default:
          modules = [];
      }
    }

    modules = modules.map((module) => {
      if (module.toLowerCase() === "xboxone") {
        return "xboxseriesxs";
      }
      return module;
    });
    return modules as ModuleAliases[];
  }

  installModules(modules?: ModuleAliases[]) {
    modules = this.getDefaultModulesIfNull(modules);
    if (this.modulesAreInstalled(modules)) {
      core.info("Modules already installed!");
    } else {
      if (!this.modulesAreInstalled(modules)) {
        const osModule = this._getRequiredOsModule();
        let targetAndOsModules = modules;
        if (osModule) {
          targetAndOsModules = modules.concat(osModule);
        }

        const args = [];
        args.push(
          `/rp=${this.runtimeDir}`,
          `/ru=${this._inferFeed()}`,
          `/uf=${this.userDir}`,
          `/m=${targetAndOsModules.join(",")}`,
          `--`,
          `Runtime`,
          `Install`,
          this.targetRuntime
        );

        core.info(this.igorExecutable);
        core.info(args.join("\n"));
        core.info([this.igorExecutable, args.join(" ")].join(" "));
        ps.spawnSync(this.igorExecutable, args, {
          stdio: "inherit",
          cwd: path.dirname(this.igorExecutable)
        });
        this.targetModules = targetAndOsModules;
      } else {
        core.info("Runtime is already installed!");
      }
    }
    this.checkFfmpeg();
    this.targetRuntimeDir = path.join(
      this.runtimeDir,
      `runtime-${this.targetRuntime}`
    );
    if (platform() !== "win32") {
      this.postInstall();
    }
  }

  modulesAreInstalled(modules: ModuleAliases[]) {
    const runtimeReceiptPath = path.join(
      this.runtimeDir,
      `runtime-${this.targetRuntime}`,
      "receipt.json"
    );
    if (!fs.existsSync(runtimeReceiptPath)) {
      return false;
    }

    for (const module of modules) {
      const requiredModules = this._getRequiredModules(module);
      const downloadedModules = Object.keys(
        fs.readJSONSync(runtimeReceiptPath)
      );
      if (!requiredModules.every((i) => downloadedModules.includes(i))) {
        return false;
      }
    }
    return true;
  }

  private _runtimeExists(runtimeUrl: string) {
    const args = [];
    args.push(
      `/rp=${this.runtimeDir}`,
      `/ru=${runtimeUrl}`,
      `/uf=${this.userDir}`,
      `--`,
      `Runtime`,
      `Info`,
      this.targetRuntime
    );

    const cmd = this.igorExecutable;
    const res = ps.spawnSync(cmd, args, {
      cwd: path.dirname(cmd)
    });
    const output = res.output.toString();
    core.info(output);
    return output.includes(this.targetRuntime);
  }

  /**
   * @description Create a working dir where the local_settings is copied to. The local_settings file will also point to the temp and cache dir.
   */
  populateUserDir() {
    fs.writeJsonSync(this.workingDirLocalSettings, this._createLocalSettings());
    let devicesJsonContent = { mac: {} };
    if (this.devicesSettingsFile) {
      core.info(`Using devices settings file: ${this.devicesSettingsFile}`);
      const fileContent = fs.readJsonSync(this.devicesSettingsFile);
      devicesJsonContent = fileContent;
    }
    fs.writeJsonSync(this.workingDirDevices, devicesJsonContent);
  }

  private _createLocalSettings() {
    const visual_studio_path_2022 =
      "C:\\Program Files\\Microsoft Visual Studio\\2022\\Enterprise\\Common7\\Tools\\VsDevCmd.bat"; //See https://github.com/actions/runner-images/blob/main/images/windows/Windows2022-Readme.md#visual-studio-enterprise-2022
    const visual_studio_path_2026 =
      "C:\\Program Files\\Microsoft Visual Studio\\18\\Enterprise\\Common7\\Tools\\VsDevCmd.bat";
    const visual_studio_path = fs.existsSync(visual_studio_path_2022)
      ? visual_studio_path_2022
      : visual_studio_path_2026;
    const defaultLocalSettings: Partial<LocalSettings> = {
      "machine.Platform Settings.Windows.visual_studio_path":
        visual_studio_path,
      "machine.Platform Settings.Xbox Series XS.visual_studio_path":
        visual_studio_path,
      "machine.Platform Settings.Switch.visual_studio_path": visual_studio_path,
      "machine.Platform Settings.Android.Paths.jdk_location":
        process.env.JAVA_HOME_11_X64,
      "machine.Platform Settings.Android.Paths.sdk_location":
        process.env.ANDROID_SDK_ROOT,
      "machine.Platform Settings.Android.Paths.ndk_location":
        process.env.ANDROID_NDK_ROOT,
      "machine.Platform Settings.Android.Packaging.full_install": false,
      "machine.Platform Settings.Android.Packaging.package_install": false,
      "machine.Platform Settings.iOS.suppress_build": true,
      "cloud.General Settings.Compiling.UseSubstForDrivePaths": false,
      "machine.Platform Settings.Android.max_heap_size": 16,
      "machine.General Settings.Paths.IDE.TempFolder": this.tempDir,
      "machine.General Settings.Paths.IDE.AssetCacheFolder": this.cacheDir,
      runtimeDir: this.runtimeDir,
      userDir: this.userDir,
      targetRuntime: this.targetRuntime,
      "machine.Platform Settings.operagx.sdk_dir": process.env.EMSDK,
      "machine.Platform Settings.operagx.default_package_choice": 4,
      "machine.Platform Settings.macOS.suppress_build": true
    };

    const localSettings = defaultLocalSettings;
    if (this.localSettingsFile) {
      if (!fs.existsSync(this.localSettingsFile)) {
        core.warning(
          `Local settings file does not exist: ${this.localSettingsFile}`
        );
      } else {
        core.info(`Using local settings file: ${this.localSettingsFile}`);
        const fileContent = fs.readJsonSync(this.localSettingsFile);
        Object.assign(localSettings, fileContent);
      }
    }
    return localSettings;
  }

  private _getRequiredOsModule() {
    const versionParts = this._getVersionParts(this.targetRuntime);
    const major = parseInt(versionParts.major);
    if (major >= 2023) {
      let os;
      switch (platform()) {
        case "win32":
          os = "windows";
          break;
        case "darwin":
          os = "osx";
          break;
        case "linux":
          os = "linux";
          break;
      }
      const baseOsModule = `base-module-${os}-${process.arch}`;
      return baseOsModule;
    } else {
      return undefined;
    }
  }

  private _getRequiredModules(targetPlatform: ModuleAliases) {
    const platformLower = targetPlatform.toLocaleLowerCase();
    let requiredModules: (keyof RuntimeReceipt | string)[];
    switch (platformLower) {
      case "android":
        requiredModules = ["android"];
        break;
      case "windows":
        requiredModules = ["windows", "windowsYYC"];
        break;
      case "mac":
        requiredModules = ["mac", "macYYC"];
        break;
      case "ios":
        requiredModules = ["ios"];
        break;
      case "linux":
        requiredModules = ["linux", "linuxYYC"];
        break;
      case "xboxone":
      case "xboxseriesxs":
        requiredModules = ["xboxseriesxs"];
        break;
      case "switch":
        requiredModules = ["switch"];
        break;
      case "operagx":
        requiredModules = ["operagx", "operagxYYC"];
        break;
      default:
        throw new Error(`${targetPlatform} is not supported!`);
    }
    const requiredOsModule = this._getRequiredOsModule();
    if (requiredOsModule) {
      requiredModules.push(requiredOsModule);
    }
    requiredModules.push("base");
    return requiredModules;
  }

  private _inferFeed() {
    const feeds = [
      "https://gms.yoyogames.com/Zeus-Runtime-NuBeta.rss",
      "https://gms.yoyogames.com/Zeus-Runtime-NuBeta-I.rss",
      "https://gms.yoyogames.com/Zeus-Runtime.rss",
      "https://gms.yoyogames.com/Zeus-Runtime-LTS.rss",
      "https://gms.yoyogames.com/Zeus-Runtime-LTS2026.rss",
      "https://gms.yoyogames.com/Zeus-Runtime-Nocturnus-I.rss"
    ];

    for (const feed of feeds) {
      if (this._runtimeExists(feed)) {
        //Cache busting by adding day and hour to the feed url
        const date = new Date();
        const day = date.getDay();
        const hour = date.getHours();
        const cacheBustingPostfix = `?day=${day}&hour=${hour}`;
        return feed + cacheBustingPostfix;
      }
    }

    throw "Runtime does not exist in GameMaker's RSS feed!";
  }

  private _getVersionParts(version: string) {
    const versionParts = version.split(".");
    return {
      major: versionParts[0],
      minor: versionParts[1],
      patch: versionParts[2],
      revision: versionParts[3]
    };
  }

  private checkFfmpeg() {
    const ffmpegPath = path.join(
      this.runtimeDir,
      `runtime-${this.targetRuntime}`,
      "bin",
      "ffmpeg"
    );
    if (!fs.existsSync(ffmpegPath)) {
      core.warning("Runtime is missing ffmpeg!");
    }
  }

  private postInstall() {
    const targetRuntimeBinDir = path.join(this.targetRuntimeDir, "bin");
    let postInstallScript = "linux-post-install.sh";
    if (platform() === "darwin") {
      postInstallScript = "mac-post-install.sh";
    }
    const postInstallSh = path.join(targetRuntimeBinDir, postInstallScript);

    if (fs.existsSync(postInstallSh)) {
      core.info("Running post install scripts.");
      fs.chmodSync(postInstallSh, 0o777);
      ps.spawnSync("sh", [postInstallSh], {
        stdio: "inherit",
        cwd: this.targetRuntimeDir
      });
    }

    const versionParts = this._getVersionParts(this.targetRuntime);
    const major = parseInt(versionParts.major);
    const minor = parseInt(versionParts.minor);
    if (
      ((minor > 2 && minor < 100) || (minor >= 100 && minor < 300)) &&
      major < 2023 &&
      platform() === "linux"
    ) {
      //Linux is case sensitive, and the compiler uses Capital `Android` for some older runtimes.
      const androidPath = path.join(this.targetRuntimeDir, "android");
      if (fs.existsSync(androidPath)) {
        const androidNewPath = path.join(this.targetRuntimeDir, "Android");
        fs.renameSync(androidPath, androidNewPath);
      }
    }

    if (platform() === "darwin") {
      const optimizeSh = path.join(
        targetRuntimeBinDir,
        "mac-optimise-runtime.sh"
      );
      if (fs.existsSync(optimizeSh)) {
        core.info("Running mac optimize runtime scripts.");
        fs.chmodSync(optimizeSh, 0o777);
        ps.spawnSync("sh", [optimizeSh], {
          stdio: "inherit",
          cwd: this.targetRuntimeDir
        });
      }
    }

    const png_crush_dir = path.join(targetRuntimeBinDir, "pngcrush");
    if (fs.existsSync(png_crush_dir)) {
      fs.chmodSync(png_crush_dir, 0o777);
    }
  }
}
