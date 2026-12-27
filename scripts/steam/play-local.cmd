@echo off
setlocal
set "SLIME_QA_ROOT=%LOCALAPPDATA%\SlimeFable\SteamLocalTest"
set "SLIME_QA_ACCOUNT=qa1"
set "SLIME_QA_OFFLINE="
set "WEBVIEW2_USER_DATA_FOLDER=%SLIME_QA_ROOT%\WebView"
"%~dp0content\SlimeFable-QA.exe"
