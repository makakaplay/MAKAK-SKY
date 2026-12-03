# MAKAK SKY 1.0

Офлайн-авиасимулятор MAKAK PLAY.

- [Играть](https://makakaplay.github.io/MAKAK-SKY/)
- [APK](https://makakaplay.github.io/MAKAK-SKY/MAKAK_SKY_v1.0.apk) — доступен после успешной сборки и публикации.
- [GitHub Actions](https://github.com/makakaplay/MAKAK-SKY/actions)

4 самолёта, 3 аэропорта, 6 погодных режимов, карьера, испытания и школа пилотов.
Веб-версия поддерживает офлайн после первого успешного кеширования. APK использует локальные ресурсы в Android WebView, без разрешения INTERNET. Сборка debug подписана тестовым ключом; для стабильных обновлений нужна постоянная приватная подпись.
Публикация: Settings → Pages → Source: GitHub Actions.
Локальная сборка: Python с cairosvg, Android SDK 34, JDK 17, Gradle 8.7. Выполнить python scripts/prepare.py, затем gradle -p android :app:assembleDebug.
