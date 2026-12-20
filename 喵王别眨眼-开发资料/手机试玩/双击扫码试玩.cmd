@echo off
setlocal EnableExtensions
chcp 65001 >nul
title 喵王别眨眼 - 手机同网试玩
pushd "%~dp0"
set "JSBIN="
for /f "delims=" %%N in ('where.exe node.exe 2^>nul') do if not defined JSBIN set "JSBIN=%%N"
if not defined JSBIN for /d %%D in ("%LOCALAPPDATA%\Programs\node-v*-win-x64") do if exist "%%D\node.exe" set "JSBIN=%%D\node.exe"
if not defined JSBIN if exist "D:\tools\node\node.exe" set "JSBIN=D:\tools\node\node.exe"
if not defined JSBIN (
  echo 需要 Node.js 18 或更高版本。电脑版试玩无需安装，直接打开根目录的 HTML 文件即可。
  pause
  popd
  exit /b 1
)
"%JSBIN%" "%~dp0lan.cjs"
if errorlevel 1 pause
popd
endlocal
