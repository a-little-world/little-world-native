# Changelog

## [1.7.2](https://github.com/a-little-world/little-world-native/compare/v1.7.1...v1.7.2) (2026-12-29)


### Bug Fixes

* exit fullscreen first on back press in calls ([4a57095](https://github.com/a-little-world/little-world-native/commit/4a57095069aaa8e8b75b3b6f41d611c004482943))
* show fullscreen button in calls on native tablets ([6ac3437](https://github.com/a-little-world/little-world-native/commit/6ac3437a1b1cb35290ea3da518e4589b5431117d))
* show fullscreen button in calls on native tablets ([#303](https://github.com/a-little-world/little-world-native/issues/303)) ([5a605c6](https://github.com/a-little-world/little-world-native/commit/5a605c657e128382181726a59ec690a95a841507))
* show fullscreen button only in desktop call layout ([3d1ccdc](https://github.com/a-little-world/little-world-native/commit/3d1ccdc6bc47fc2c309c2e2e271681856e7e9d5b))

## [1.7.1](https://github.com/a-little-world/little-world-native/compare/v1.7.0...v1.7.1) (2026-12-01)


### Bug Fixes

* **random-calls:** fall back to the default image when a profile image is not a URL (a-little-world/little-world-frontend[#482](https://github.com/a-little-world/little-world-native/issues/482)) ([136cfec](https://github.com/a-little-world/little-world-native/commit/136cfecca6a37dfe14178ea187a5cab003fe73c5))
* **random-calls:** fall back to the default image when a profile image is not a URL (a-little-world/little-world-frontend[#482](https://github.com/a-little-world/little-world-native/issues/482)) ([f10b119](https://github.com/a-little-world/little-world-native/commit/f10b119c4d8a3a7477c2fcc8cedff07c6a7609a0))
* **random-calls:** handle hidden tabs and replaced sessions, and stop wrongly treating users as guests (a-little-world/little-world-frontend[#480](https://github.com/a-little-world/little-world-native/issues/480)) ([136cfec](https://github.com/a-little-world/little-world-native/commit/136cfecca6a37dfe14178ea187a5cab003fe73c5))
* **random-calls:** handle hidden tabs and replaced sessions, and stop wrongly treating users as guests (a-little-world/little-world-frontend[#480](https://github.com/a-little-world/little-world-native/issues/480)) ([f10b119](https://github.com/a-little-world/little-world-native/commit/f10b119c4d8a3a7477c2fcc8cedff07c6a7609a0))

## [1.7.0](https://github.com/a-little-world/little-world-native/compare/v1.6.0...v1.7.0) (2026-11-30)


### Features

* **advent:** add Advent tab on Home where learners can book and cancel ([22b132a](https://github.com/a-little-world/little-world-native/commit/22b132a73f2e7354ffe33de64f0e7e2353d0ff40))
* **advent:** confirm Advent signups by email and sign guests in with a ([ffbfb24](https://github.com/a-little-world/little-world-native/commit/ffbfb24f2d1b7bfd76edd4b684cfa042121e8ac6))
* let partner guests complete a full account after their call ([9118c41](https://github.com/a-little-world/little-world-native/commit/9118c4145fcb8069a54c0086b8f986591d03c977))
* **random-calls:** add guest lobby, after-call and session-ended pages ([22b132a](https://github.com/a-little-world/little-world-native/commit/22b132a73f2e7354ffe33de64f0e7e2353d0ff40))
* start new pages at the top and restore the scroll position on ([22b132a](https://github.com/a-little-world/little-world-native/commit/22b132a73f2e7354ffe33de64f0e7e2353d0ff40))


### Bug Fixes

* Frontend issues with GRC ([2e9e466](https://github.com/a-little-world/little-world-native/commit/2e9e466a028576e42411f5121e796a0f31f34e2f))
* frontend routing fix for community random calls ([d63dd89](https://github.com/a-little-world/little-world-native/commit/d63dd8969cd36c2e8195bc9e748f435ed689e05b))
* **random-calls:** handle each websocket message only once so message ([ffbfb24](https://github.com/a-little-world/little-world-native/commit/ffbfb24f2d1b7bfd76edd4b684cfa042121e8ac6))
* show advent calendar only to onboarded learners ([d63dd89](https://github.com/a-little-world/little-world-native/commit/d63dd8969cd36c2e8195bc9e748f435ed689e05b))
* silence notifications during calls ([#269](https://github.com/a-little-world/little-world-native/issues/269)) ([83b4b68](https://github.com/a-little-world/little-world-native/commit/83b4b689630db258bd520192707ee8cc85fb29da))

## [1.6.0](https://github.com/a-little-world/little-world-native/compare/v1.5.0...v1.6.0) (2026-11-18)


### Features

* add match nudges to progress panel ([4f6595c](https://github.com/a-little-world/little-world-native/commit/4f6595c143d2950c9b77b14f8d8784678537a720))
* allow sending push notifications also trough web sockets ([#245](https://github.com/a-little-world/little-world-native/issues/245)) ([898cf07](https://github.com/a-little-world/little-world-native/commit/898cf07515208e0a5f99a2242548f2cdc9f35400))
* enable logging of all network requests in debugging mode ([#261](https://github.com/a-little-world/little-world-native/issues/261)) ([7f416c9](https://github.com/a-little-world/little-world-native/commit/7f416c9238c29ee7391954c25a18e85252255aa0))
* preserve deep-link destination through login ([ea97935](https://github.com/a-little-world/little-world-native/commit/ea9793502dc8409cce9b3705dc751525a13e2422))
* video calls portrait layout ([#237](https://github.com/a-little-world/little-world-native/issues/237)) ([2015cad](https://github.com/a-little-world/little-world-native/commit/2015cadc4034069eed2bdb57919f99abc0fbcc52))


### Bug Fixes

* add safe are insets to debug panel trigger ([#264](https://github.com/a-little-world/little-world-native/issues/264)) ([a924aab](https://github.com/a-little-world/little-world-native/commit/a924aab0f522f4738877d575f98705e6b4b8af35))
* chat date headers not dimming when menu is open ([a2ab76e](https://github.com/a-little-world/little-world-native/commit/a2ab76e9136539fdedf4dd9ce60558f88d2bd7f6))
* form data uploads and media fetches ([#263](https://github.com/a-little-world/little-world-native/issues/263)) ([2a0469c](https://github.com/a-little-world/little-world-native/commit/2a0469c9f82ded6aa71200e7dd5663179dc0d5d2))
* keep app attest key when apple server is unavailable ([#268](https://github.com/a-little-world/little-world-native/issues/268)) ([7cb541f](https://github.com/a-little-world/little-world-native/commit/7cb541f13a8832ecfe871d8a4f1f6088e01d8534))
* let env integrity bypass token override debug panel settings ([#277](https://github.com/a-little-world/little-world-native/issues/277)) ([d823323](https://github.com/a-little-world/little-world-native/commit/d8233239e7f10bb8ffc566deb36bb889f031ef20)), closes [#276](https://github.com/a-little-world/little-world-native/issues/276)
* websocket connections now close and restore on app focus changes ([898cf07](https://github.com/a-little-world/little-world-native/commit/898cf07515208e0a5f99a2242548f2cdc9f35400))

## [1.5.0](https://github.com/a-little-world/little-world-native/compare/v1.4.1...v1.5.0) (2026-11-06)


### Features

* update expo sdk to 57 ([#256](https://github.com/a-little-world/little-world-native/issues/256)) ([810ea2e](https://github.com/a-little-world/little-world-native/commit/810ea2e48454e8e1c7f3ae60a2277012f04f20ba))


### Bug Fixes

* polyfill es2022 apis for old android webviews ([#257](https://github.com/a-little-world/little-world-native/issues/257)) ([28a5e2c](https://github.com/a-little-world/little-world-native/commit/28a5e2c201fc6e2fc0014a27c6e1b1436c6f6031))

## [1.4.1](https://github.com/a-little-world/little-world-native/compare/v1.4.0...v1.4.1) (2026-11-06)


### Bug Fixes

* webview timeout hotfix ([#251](https://github.com/a-little-world/little-world-native/issues/251)) ([da5c921](https://github.com/a-little-world/little-world-native/commit/da5c9218cb55853e31686c82fd1e39f1b3c247ad))

## [1.4.0](https://github.com/a-little-world/little-world-native/compare/v1.3.0...v1.4.0) (2026-11-02)


### Features

* catch webview errors and add sentry to native webview ([#235](https://github.com/a-little-world/little-world-native/issues/235)) ([56d1404](https://github.com/a-little-world/little-world-native/commit/56d140431d0290f0fe65e1847dcd1738cdeedc67))


### Bug Fixes

* dom communication issues ([#231](https://github.com/a-little-world/little-world-native/issues/231)) ([4eac044](https://github.com/a-little-world/little-world-native/commit/4eac044695abc82793de9e7b4c4176c857cb591c))

## [1.3.0](https://github.com/a-little-world/little-world-native/compare/v1.2.3...v1.3.0) (2026-10-28)


### Features

* Enable E2E-encryption in video calls ([#216](https://github.com/a-little-world/little-world-native/issues/216)) ([f23988e](https://github.com/a-little-world/little-world-native/commit/f23988e7942105db8952d7e781d06ab5172c3c82)), closes [#26](https://github.com/a-little-world/little-world-native/issues/26)
* **Notifications:** Add missed call notification ([#203](https://github.com/a-little-world/little-world-native/issues/203)) ([1cd8bf7](https://github.com/a-little-world/little-world-native/commit/1cd8bf7fb1d4cdb7d0d26e6920a7964a0d237d9f))


### Bug Fixes

* **deps:** update all non-major dependencies ([48680d1](https://github.com/a-little-world/little-world-native/commit/48680d1be527808245206d28cde742b68585d6a7))
* **deps:** update all non-major dependencies ([284ee11](https://github.com/a-little-world/little-world-native/commit/284ee115cda128c6c0390f1c25e3f41b18661437))
* **deps:** update dependency http-proxy-middleware to ^3.0.7 [security] ([f4d102d](https://github.com/a-little-world/little-world-native/commit/f4d102d5b9f0ad4c92586c2c3052864fc2c0dc61))
* dialog background blur + close button safe area overlap ([#222](https://github.com/a-little-world/little-world-native/issues/222)) ([e05f9de](https://github.com/a-little-world/little-world-native/commit/e05f9ded13c066c9862a72bab7cb520075eeb1a8))
* do not show session expiry message when logging out ([#192](https://github.com/a-little-world/little-world-native/issues/192)) ([086ded4](https://github.com/a-little-world/little-world-native/commit/086ded439e8f3ea03ec8cca0d09aaaaf468f0fc1))
* font bundling ([#198](https://github.com/a-little-world/little-world-native/issues/198)) ([a29d852](https://github.com/a-little-world/little-world-native/commit/a29d852136714a36f8bc8bcba486285e2c8b3a48))
* **Notification:** remove duplicate notification handler ([#207](https://github.com/a-little-world/little-world-native/issues/207)) ([2f8344d](https://github.com/a-little-world/little-world-native/commit/2f8344d78a9952ec183f1952c6424e7075b4e571))
* remove youtube tracking params from links + fix parser to ignore them ([#168](https://github.com/a-little-world/little-world-native/issues/168)) ([d32be7e](https://github.com/a-little-world/little-world-native/commit/d32be7e8c7797e86e72b0959319c414255a87d72))
* revert shared frontend package update ([#202](https://github.com/a-little-world/little-world-native/issues/202)) ([b71b3a2](https://github.com/a-little-world/little-world-native/commit/b71b3a2ab3435736337510f6e7069d870e475aab))
* webview request timeouts ([#206](https://github.com/a-little-world/little-world-native/issues/206)) ([5c5971f](https://github.com/a-little-world/little-world-native/commit/5c5971f5208caaa6d8ed1cdbb7190d67f1cc8377))

## [1.2.3](https://github.com/a-little-world/little-world-native/compare/v1.2.2...v1.2.3) (2026-10-09)


### Bug Fixes

* youtube video embed inside self onboarding ([#147](https://github.com/a-little-world/little-world-native/issues/147)) ([33a6c5f](https://github.com/a-little-world/little-world-native/commit/33a6c5f595ff51fa202f358e138aa2456d0b09e7))

## [1.2.2](https://github.com/a-little-world/little-world-native/compare/v1.2.1...v1.2.2) (2026-10-06)


### Bug Fixes

* allow going to matches profile on new match popup ([#132](https://github.com/a-little-world/little-world-native/issues/132)) ([a8ada6e](https://github.com/a-little-world/little-world-native/commit/a8ada6e9193ef02ce13e2d8099a4cc307d3c16bc))
* bug calcom appointment booking not working ([#134](https://github.com/a-little-world/little-world-native/issues/134)) ([dc4a343](https://github.com/a-little-world/little-world-native/commit/dc4a3439b296da7951c72cbffde84d07f3111ca2))
* donation page not rendering correctly ([#131](https://github.com/a-little-world/little-world-native/issues/131)) ([48ee116](https://github.com/a-little-world/little-world-native/commit/48ee1161592b2749806462a2a7f6b448876c069a))
* iOS app crashes upon startup ([#138](https://github.com/a-little-world/little-world-native/issues/138)) ([ce2228b](https://github.com/a-little-world/little-world-native/commit/ce2228b48050b5b56df9ccc37ee15d49bf1fe32e))
* modal close button alignment ([#130](https://github.com/a-little-world/little-world-native/issues/130)) ([7d3f761](https://github.com/a-little-world/little-world-native/commit/7d3f7617e5d9594c62ecfe1a9c5281729eadc753))
* push token registration fails ([#126](https://github.com/a-little-world/little-world-native/issues/126)) ([158fb4e](https://github.com/a-little-world/little-world-native/commit/158fb4e31e35daf48fe022a1b8e2eea80a064955))

## [1.2.1](https://github.com/a-little-world/little-world-native/compare/v1.2.0...v1.2.1) (2026-09-28)


### Bug Fixes

* bug material bestellen via the app ([#115](https://github.com/a-little-world/little-world-native/issues/115)) ([6452128](https://github.com/a-little-world/little-world-native/commit/6452128a4296b2818c9814ff856241888b066189))
* call audio issues ([#118](https://github.com/a-little-world/little-world-native/issues/118)) ([9fd2bcb](https://github.com/a-little-world/little-world-native/commit/9fd2bcba56bc22f7fdb7de34207978e9801236a2))

## [1.2.0](https://github.com/a-little-world/little-world-native/compare/v1.1.0...v1.2.0) (2026-09-11)


### Features

* Implement push notifications ([#101](https://github.com/a-little-world/little-world-native/issues/101)) ([af10f22](https://github.com/a-little-world/little-world-native/commit/af10f22c42a975659239d452e49251236651e25f))


### Bug Fixes

* allow landscape orientation ([#104](https://github.com/a-little-world/little-world-native/issues/104)) ([522f631](https://github.com/a-little-world/little-world-native/commit/522f63160fce53689f73521e0654d099dfeee838))
* call screen no longer overlaps with navigation buttons ([#103](https://github.com/a-little-world/little-world-native/issues/103)) ([a393318](https://github.com/a-little-world/little-world-native/commit/a393318ac69e4e6786e4ae3f6c02b0881224982d))
* move token refreshes to native ([#106](https://github.com/a-little-world/little-world-native/issues/106)) ([5de3367](https://github.com/a-little-world/little-world-native/commit/5de3367df20c69a2ba734a54a196a59945c1078d))
* Update app Icon on Android ([#112](https://github.com/a-little-world/little-world-native/issues/112)) ([db815a4](https://github.com/a-little-world/little-world-native/commit/db815a43edff0da1658c3849c268042a25eda12e))

## [1.1.0](https://github.com/a-little-world/little-world-native/compare/v1.0.31...v1.1.0) (2026-07-17)


### Features

* add integrity check bypass ([#91](https://github.com/a-little-world/little-world-native/issues/91)) ([c56a58c](https://github.com/a-little-world/little-world-native/commit/c56a58ccbd5e254337ee119a353394f39a046bdc)), closes [#77](https://github.com/a-little-world/little-world-native/issues/77)
* implement native back navigation using gestures ([#85](https://github.com/a-little-world/little-world-native/issues/85)) ([7987330](https://github.com/a-little-world/little-world-native/commit/798733037848a8d6eca65f31787c7f1698faea6e)), closes [#78](https://github.com/a-little-world/little-world-native/issues/78)


### Bug Fixes

* Optimistically start on app home page when stored tokens exist ([#90](https://github.com/a-little-world/little-world-native/issues/90)) ([c6b38a8](https://github.com/a-little-world/little-world-native/commit/c6b38a856277fd781797dfc6bec9f81c5afcd65c)), closes [#86](https://github.com/a-little-world/little-world-native/issues/86)
* remove underline and blue coloring of links ([#87](https://github.com/a-little-world/little-world-native/issues/87)) ([a7422ce](https://github.com/a-little-world/little-world-native/commit/a7422ce343da26637e6767012f943d3221cd74a0))

## [1.0.31](https://github.com/a-little-world/little-world-native/compare/v1.0.30...v1.0.31) (2026-06-22)


### Bug Fixes

* remove dead "littleplanet" imports ([#70](https://github.com/a-little-world/little-world-native/issues/70)) ([59ecccc](https://github.com/a-little-world/little-world-native/commit/59eccccbdda6eedbd4ee3bb55c224a2fe859c194))
