# Changelog

## [1.4.4](https://github.com/bscotch/igor-setup/compare/v1.4.3...v1.4.4) (2026-12-16)


### Bug Fixes

* Can properly discover the LTS runtimes based on the IDE version in the yyp. ([03a3747](https://github.com/bscotch/igor-setup/commit/03a374768b3a53a5efff7f69e1303d52c151f5ff))

## [1.4.3](https://github.com/bscotch/igor-setup/compare/v1.4.2...v1.4.3) (2026-12-16)


### Bug Fixes

* Can properly discover the LTS runtimes based on the IDE version in the yyp. ([03a3747](https://github.com/bscotch/igor-setup/commit/03a374768b3a53a5efff7f69e1303d52c151f5ff))

## [1.4.2](https://github.com/bscotch/igor-setup/compare/v1.4.1...v1.4.2) (2026-06-04)


### Bug Fixes

* Stop parsing the user name and id and just use the tempUser dir as the user settings dir. This makes the dir deterministic and we can cache and restore it. ([5fd3c85](https://github.com/bscotch/igor-setup/commit/5fd3c850ddac417519ada3e354cd0a2e12f3f8ca))

## [1.4.1](https://github.com/bscotch/igor-setup/compare/v1.4.0...v1.4.1) (2026-06-04)


### Bug Fixes

* License file caching should now work correctly. ([7b97710](https://github.com/bscotch/igor-setup/commit/7b9771003502523c448fcb321f8765551d9a6e0b))

## [1.4.0](https://github.com/bscotch/igor-setup/compare/v1.3.0...v1.4.0) (2026-05-28)


### Features

* add support for gamemaker lts 2026, thanks @BenjaminHalko for the contribution! closes [#22](https://github.com/bscotch/igor-setup/issues/22) ([5d37d17](https://github.com/bscotch/igor-setup/commit/5d37d1717798cc607c038048c9759cb2ecf688b5))
* support visual studio 2026, thanks @BenjaminHalko for the contribution! closes [#21](https://github.com/bscotch/igor-setup/issues/21) ([5d37d17](https://github.com/bscotch/igor-setup/commit/5d37d1717798cc607c038048c9759cb2ecf688b5))

## [1.3.0](https://github.com/bscotch/igor-setup/compare/v1.2.1...v1.3.0) (2026-01-06)


### Features

* Added support for specifying OperaGX SDK path. ([921db4c](https://github.com/bscotch/igor-setup/commit/921db4c058d14e1692ddcb251bebde3947f24ac5))
* Added the field "machine.Platform Settings.macOS.suppress_build" for local settings. ([f49181f](https://github.com/bscotch/igor-setup/commit/f49181f005472bd1a88afdb6d6db63a993e8ef2e))

## [1.2.1](https://github.com/bscotch/igor-setup/compare/v1.2.0...v1.2.1) (2025-12-08)


### Bug Fixes

* use email for user folder ([a3a169c](https://github.com/bscotch/igor-setup/commit/a3a169ca9d4cf144afb047ff376cd1f82f33af35))

## [1.2.0](https://github.com/bscotch/igor-setup/compare/v1.1.4...v1.2.0) (2025-11-24)


### Features

* Added support for Nintendo Switch. ([9cbb694](https://github.com/bscotch/igor-setup/commit/9cbb69488d53bc00b18f6652d7d3bda3269f1abc))
* Added support for Xbox. ([56fe2b0](https://github.com/bscotch/igor-setup/commit/56fe2b0b30b21dfc98b7cfff80529585d7435a19))


### Bug Fixes

* Dependency updates ([5d0bff2](https://github.com/bscotch/igor-setup/commit/5d0bff2c6305cc68db42f3c734873732452a019e))
* Xboxone module should install Xbox Series XS module instead. ([f252798](https://github.com/bscotch/igor-setup/commit/f252798b94c46d534a1c43c9fc9fed086c05c561))

## [1.1.4](https://github.com/bscotch/igor-setup/compare/v1.1.3...v1.1.4) (2025-05-23)


### Bug Fixes

* Now accommodates the new Igor bootstrapper file structure. ([2cb075f](https://github.com/bscotch/igor-setup/commit/2cb075f7865fce1960817594c59d259378d0d2c0))
* Should be able to handle the legacy and new file structure on Windows. ([e1c30a3](https://github.com/bscotch/igor-setup/commit/e1c30a360f7e0906f3c0e469a302dc544edabc6c))

## [1.1.3](https://github.com/bscotch/igor-setup/compare/v1.1.2...v1.1.3) (2025-05-19)


### Bug Fixes

* Boot strapper failing to install could stall the run. ([c18ebf3](https://github.com/bscotch/igor-setup/commit/c18ebf32d07b3655a1f586a38cb527d91e4443ea))

## [1.1.2](https://github.com/bscotch/igor-setup/compare/v1.1.1...v1.1.2) (2025-05-02)


### Bug Fixes

* Caching failing due to @actions/cache being outdated. ([87bd111](https://github.com/bscotch/igor-setup/commit/87bd11183ed011fa699198a4b73d50a32556dfdf))

## 1.0.0 (2024-05-02)


### Features

* Allow specifying both runtime-version and target-yyp, but runtime-version will take precedence. ([130ab74](https://github.com/bscotch/igor-setup/commit/130ab743967e30df05ae50f6d51cd1e1817bde26))
