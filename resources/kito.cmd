@echo off
rem Kito CLI / MCP server (installed app): runs the bundled CLI with Electron's built-in Node.
set ELECTRON_RUN_AS_NODE=1
"%~dp0Kito.exe" "%~dp0resources\app.asar\out\cli\kito.js" %*
