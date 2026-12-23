## [1.20.0](https://github.com/crate-works/downloader/compare/v1.19.0...v1.20.0) (2026-12-23)

### Features

* block no media types unless an archive lists them ([#35](https://github.com/crate-works/downloader/issues/35)) ([f65cf43](https://github.com/crate-works/downloader/commit/f65cf4371efa2914f6d3bc74238f7ef7e211ac83))
* let each archive choose which media types can't be downloaded ([#35](https://github.com/crate-works/downloader/issues/35)) ([36502f3](https://github.com/crate-works/downloader/commit/36502f354199e3264cb9562f0933eaa0c3627435))
* let people browse and download open files without logging in ([#41](https://github.com/crate-works/downloader/issues/41)) ([68efd5e](https://github.com/crate-works/downloader/commit/68efd5ebe2566b2a846a5f268b745df8eb37cd81))

### Bug Fixes

* block cross-site calls to server functions ([02181a9](https://github.com/crate-works/downloader/commit/02181a92b77cbde995f0de3254c2e72da84c064a))
* **deps:** ignore unused exports in the vendored shadcn/ui components ([68e5d5d](https://github.com/crate-works/downloader/commit/68e5d5db56170d2f5079f89c3197b47059406c7c))
* **deps:** keep hidden commit types out of the changelog ([4d98803](https://github.com/crate-works/downloader/commit/4d98803179e1269d9d37976975c13b76c3eecb1e))
* **deps:** migrate the Biome config to 2.6.12 ([3963bf5](https://github.com/crate-works/downloader/commit/3963bf52c94c8873c906b65753d1a751bcae025c))
* give a ticked collection with nothing in it a folder in the zip ([#36](https://github.com/crate-works/downloader/issues/36)) ([12e3327](https://github.com/crate-works/downloader/commit/12e3327fa26634fbd549288d4ab489931394e909))
* include sub-collections and loose files when browsing a collection ([#36](https://github.com/crate-works/downloader/issues/36)) ([f2c374d](https://github.com/crate-works/downloader/commit/f2c374d424ee5996a97c833c301d680cf6b6be5a))
* keep keyboard focus when an export is stopped ([ee75308](https://github.com/crate-works/downloader/commit/ee7530863c1925d1e0cba3d1b816e8fea1df2ac0))
* offer signed-in people the apply link on restricted files ([#37](https://github.com/crate-works/downloader/issues/37)) ([f0f8d59](https://github.com/crate-works/downloader/commit/f0f8d59d1ba7d11ffa43306374c8d1063838fb1b))

### Dependencies

* **deps:** drop build permissions for packages no longer installed ([79b6b74](https://github.com/crate-works/downloader/commit/79b6b74e244abae9c7922e3a3f2c56f41c833e78))
* **deps:** drop the unused trust policy exclusion ([2935d62](https://github.com/crate-works/downloader/commit/2935d62142d353589e3c817ff35538478d4e7bb8))
* **deps:** update dependencies to latest ([1f6e516](https://github.com/crate-works/downloader/commit/1f6e516fa614f1332bae1d8e35335f053b0cd9b3))
* **deps:** update dependencies within ranges ([8d0f851](https://github.com/crate-works/downloader/commit/8d0f8516439aaf4244afa52780a0cc44184ec0de))
* **deps:** update pnpm and workspace config ([f4376b1](https://github.com/crate-works/downloader/commit/f4376b1f40a16a1d438efc0f8fb7d24212f10bc9))
* **deps:** update pnpm to 12.30.1 ([33ee138](https://github.com/crate-works/downloader/commit/33ee13876adda56d7a623a63de45668ee572fa58))

## [1.19.0](https://github.com/crate-works/downloader/compare/v1.18.0...v1.19.0) (2026-12-15)

### Features

* open the browser at one collection or object from a link ([#31](https://github.com/crate-works/downloader/issues/31)) ([9e5eb3d](https://github.com/crate-works/downloader/commit/9e5eb3d1622948787f519f2befbbe19da2c6790d))

## [1.18.0](https://github.com/crate-works/downloader/compare/v1.17.0...v1.18.0) (2026-12-04)

### Features

* build the sort menu from search.sorts ([#29](https://github.com/crate-works/downloader/issues/29)) ([277925a](https://github.com/crate-works/downloader/commit/277925ac0c2a3a9d756ee0b3f79ac9e6cda8a37a))

## [1.17.0](https://github.com/crate-works/downloader/compare/v1.16.0...v1.17.0) (2026-12-03)

### Features

* offer the sorts the archive declares in its capabilities ([#25](https://github.com/crate-works/downloader/issues/25)) ([fcfb96e](https://github.com/crate-works/downloader/commit/fcfb96e54cf644625bf61ff8efc3d24b9e9523cd))
* show date facets as decades and years ([#26](https://github.com/crate-works/downloader/issues/26)) ([6b9a329](https://github.com/crate-works/downloader/commit/6b9a329c02bbcba7b9a37a3d98cbf527add1f22b))
* show facet value labels ([#24](https://github.com/crate-works/downloader/issues/24)) ([0e2d9c9](https://github.com/crate-works/downloader/commit/0e2d9c929861569c87f8b774143308a6c4457f2b))
* show more values for facets the archive cut short ([#27](https://github.com/crate-works/downloader/issues/27)) ([59917a5](https://github.com/crate-works/downloader/commit/59917a521b370a42d3fbd41038470a376f31a00e))
* show the facets the archive declares in its capabilities ([#23](https://github.com/crate-works/downloader/issues/23)) ([19aa726](https://github.com/crate-works/downloader/commit/19aa72669171b6c5597284fc9d0db520b9db1d1f))

## [1.16.0](https://github.com/crate-works/downloader/compare/v1.15.2...v1.16.0) (2026-11-26)

### Features

* **email:** send emails through SMTP when SMTP_URL is set ([#16](https://github.com/crate-works/downloader/issues/16)) ([6ccfba1](https://github.com/crate-works/downloader/commit/6ccfba16ec051fc1ddca9004f4f77d44ae2cd6bc))

## [1.15.2](https://github.com/crate-works/downloader/compare/v1.15.1...v1.15.2) (2026-11-12)

### Dependencies

* **deps:** upgrade dependencies, including nitro 3.0.261103-rc ([7d2b20e](https://github.com/crate-works/downloader/commit/7d2b20ea7d1acd710060676c5faf6d6d8c493701))

## [1.15.1](https://github.com/crate-works/downloader/compare/v1.15.0...v1.15.1) (2026-11-12)

### Bug Fixes

* track Node LTS and rebuild the image weekly ([2679c8a](https://github.com/crate-works/downloader/commit/2679c8a54ce1e2bb6ac4b6e55ac631e39ee0dc3f))

## [1.15.0](https://github.com/crate-works/downloader/compare/v1.14.7...v1.15.0) (2026-11-02)

### Features

* add optional Sentry error reporting ([f2090c9](https://github.com/crate-works/downloader/commit/f2090c91ae5fae3f45ca09eb5813671e6719645d))

### Bug Fixes

* **worker:** upload exports in 64 MiB parts ([f24d26c](https://github.com/crate-works/downloader/commit/f24d26cab9162599ac56c9ebf2f0e68b4234acd1))

## [1.14.7](https://github.com/crate-works/downloader/compare/v1.14.6...v1.14.7) (2026-09-02)

### Bug Fixes

- follow the entity RO-Crate metadata route rename ([1e237fa](https://github.com/crate-works/downloader/commit/1e237fa04bca9403975aafa0190359aaa0c4e5cd))

## [1.14.6](https://github.com/crate-works/downloader/compare/v1.14.5...v1.14.6) (2026-07-16)

## [1.14.5](https://github.com/crate-works/downloader/compare/v1.14.4...v1.14.5) (2026-07-16)

## [1.14.4](https://github.com/crate-works/downloader/compare/v1.14.3...v1.14.4) (2026-07-16)

## [1.14.3](https://github.com/crate-works/downloader/compare/v1.14.2...v1.14.3) (2026-07-16)

## [1.14.2](https://github.com/crate-works/downloader/compare/v1.14.1...v1.14.2) (2026-07-15)

## [1.14.1](https://github.com/crate-works/downloader/compare/v1.14.0...v1.14.1) (2026-07-06)

## [1.14.0](https://github.com/crate-works/downloader/compare/v1.13.0...v1.14.0) (2026-07-06)

## [1.13.0](https://github.com/crate-works/downloader/compare/v1.12.0...v1.13.0) (2026-06-16)

### Features

- **browser:** add shift-click range selection for rows ([28328e9](https://github.com/crate-works/downloader/commit/28328e9d9e7719ecb273a283f0def82f48ef2de9))
- **browser:** add sorting for search results, items and files ([5d76312](https://github.com/crate-works/downloader/commit/5d76312a4eeaa54aae2de8a397435f7af4cab096))

## [1.12.0](https://github.com/crate-works/downloader/compare/v1.11.0...v1.12.0) (2026-06-03)

### Features

- **export:** add stop button to cancel in-progress downloads ([a9f3d0d](https://github.com/crate-works/downloader/commit/a9f3d0dbb93b5cd07fafedf39a1b00f2913a23cd))

## [1.11.0](https://github.com/crate-works/downloader/compare/v1.10.0...v1.11.0) (2026-06-03)

### Features

- **browser:** add results-per-page picker ([8ed2fc9](https://github.com/crate-works/downloader/commit/8ed2fc9d3ef33e7fafca317420079e45b8f66ce6))

## [1.10.0](https://github.com/crate-works/downloader/compare/v1.9.0...v1.10.0) (2026-06-02)

### Features

- **browser:** add file-type filter bar with page prefetch ([78222de](https://github.com/crate-works/downloader/commit/78222de543675cd6b638b1457b3bc40ca16b2166))

## [1.9.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.8.2...v1.9.0) (2026-04-17)

### Features

- **export:** include directories for items without essences ([db654d6](https://github.com/paradisec-archive/arocapi-downloader/commit/db654d6ae2bc25f002c9f9a71d717740b2b09e34))

### Bug Fixes

- **browser:** paginate all items and files when exporting ([f522b75](https://github.com/paradisec-archive/arocapi-downloader/commit/f522b756856b8d3bfe132ee6e01c19b9ae3f28ce))
- harden pnpm ([e9b514e](https://github.com/paradisec-archive/arocapi-downloader/commit/e9b514e60e6e883112cf3134715bfc3c09766266))

## [1.8.2](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.8.1...v1.8.2) (2026-02-24)

### Bug Fixes

- **export:** use rollupConfig.external instead of invalid externals key ([dbb99a3](https://github.com/paradisec-archive/arocapi-downloader/commit/dbb99a3e0a17924dcd623a0a4b64aaa17cd0927e))

## [1.8.1](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.8.0...v1.8.1) (2026-02-23)

### Bug Fixes

- **export:** externalise yazl and buffer-crc32 to fix CJS/ESM interop ([f53f88e](https://github.com/paradisec-archive/arocapi-downloader/commit/f53f88e41c1353becf67cb474032b71944494064))

## [1.8.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.7.1...v1.8.0) (2026-02-23)

### Features

- **export:** replace disk-based pipeline with streaming zip to S3 ([7da70b1](https://github.com/paradisec-archive/arocapi-downloader/commit/7da70b11a8f937569499fbd14b52aec1523ee5bd))

## [1.7.1](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.7.0...v1.7.1) (2026-02-23)

### Bug Fixes

- **export:** clean up zip file after job completes ([247e053](https://github.com/paradisec-archive/arocapi-downloader/commit/247e053df122ae6708936b3bbcd0da8488aad6d0))

## [1.7.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.6.0...v1.7.0) (2026-02-23)

### Features

- **export:** add progress bars for archiving and upload phases ([9b7c92b](https://github.com/paradisec-archive/arocapi-downloader/commit/9b7c92b941d2d5562aeaceec6f758fd5a023d75e))

## [1.6.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.5.0...v1.6.0) (2026-02-23)

### Features

- **export:** add real-time export progress tracking ([2f70bcd](https://github.com/paradisec-archive/arocapi-downloader/commit/2f70bcd3bd5046776f32ab0a124957b0100334f7))
- **ui:** display build version in footer ([dc4266d](https://github.com/paradisec-archive/arocapi-downloader/commit/dc4266d54e5e342f89d2fa2aeca52574357f28c6))

## [1.5.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.4.0...v1.5.0) (2026-02-23)

### Features

- **search:** improve facet panel UX with buffered selection, search, and sorting ([618dbf2](https://github.com/paradisec-archive/arocapi-downloader/commit/618dbf21c65159b34294d0275df23e59574750fa))

## [1.4.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.3.0...v1.4.0) (2026-02-23)

### Features

- **search:** group search results by parent collection ([73cba81](https://github.com/paradisec-archive/arocapi-downloader/commit/73cba813affcbbe14a316bbcf619108f2ae11542))
- **search:** unify browse and search into single page with faceted filtering ([92bdd38](https://github.com/paradisec-archive/arocapi-downloader/commit/92bdd38117ad5585bd59a037f6ef51cbf5bd06a9))
- treat TIFF files as archival quality tier ([b0d7983](https://github.com/paradisec-archive/arocapi-downloader/commit/b0d7983ac2e85c560211815854bf09342cdceb12))

### Reverts

- Revert "feat(export): filter RO-Crate metadata to only include downloaded files" ([dce0e84](https://github.com/paradisec-archive/arocapi-downloader/commit/dce0e840930a2e935f7869a53de8c388e097255f))

## [1.3.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.2.0...v1.3.0) (2026-02-09)

### Features

- **export:** filter RO-Crate metadata to only include downloaded files ([581491d](https://github.com/paradisec-archive/arocapi-downloader/commit/581491d5eebc94b52ac6eb08d78e5be81843035a))
- **export:** notify user of missing files in download email ([6b5bc11](https://github.com/paradisec-archive/arocapi-downloader/commit/6b5bc11ac9c2f9681b01288669b6d89ca678a962))

### Bug Fixes

- cleanup quality selection ([341625f](https://github.com/paradisec-archive/arocapi-downloader/commit/341625faeca4b9975e9f489487a24639755e5ae5))

## [1.2.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.1.0...v1.2.0) (2026-02-06)

### Features

- **docker:** add BASE_PATH build argument for configurable base URL ([b076a4b](https://github.com/paradisec-archive/arocapi-downloader/commit/b076a4b37ac2cf72f95aba0fbb16bf18fa1b7a0f))
- use relative base so app can run anywhere ([a99900d](https://github.com/paradisec-archive/arocapi-downloader/commit/a99900d91c429945b622209aaf32af477e34116f))

### Bug Fixes

- broken sign in on front page ([d7e7ce0](https://github.com/paradisec-archive/arocapi-downloader/commit/d7e7ce0129ee86884ba3d658c846e6a499666ca7))
- include the collection ro-crates ([f4e4415](https://github.com/paradisec-archive/arocapi-downloader/commit/f4e4415e152d02de02a9670d9ac746701d8df18d))
- redirect url ([414c204](https://github.com/paradisec-archive/arocapi-downloader/commit/414c204d5df536acb94cc8255cd3aa01bb056a65))

## [1.1.0](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.0.2...v1.1.0) (2026-01-28)

### Features

- use relative base so app can run anywhere ([51dd1a5](https://github.com/paradisec-archive/arocapi-downloader/commit/51dd1a532498b236fa865d22f5b89442b52120f2))

## [1.0.2](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.0.1...v1.0.2) (2026-01-27)

### Bug Fixes

- tidy README.md ([cdc6823](https://github.com/paradisec-archive/arocapi-downloader/commit/cdc682395f3f91af108fcd353e71444a70f933a3))

## [1.0.1](https://github.com/paradisec-archive/arocapi-downloader/compare/v1.0.0...v1.0.1) (2026-01-27)

### Bug Fixes

- update release process ([0bf452f](https://github.com/paradisec-archive/arocapi-downloader/commit/0bf452fa50258c559b9ebb0fd467106a4e9b4600))

## 1.0.0 (2026-01-27)

### Features

- **auth:** implement OIDC authentication with pagination support ([28fc764](https://github.com/paradisec-archive/arocapi-downloader/commit/28fc76414b53bbd44f1b6d966c48314e0f89d94a))
