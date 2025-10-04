@echo off
title 猜数字（Flask）- 一键启动
REM 双击本文件即可：会打开命令行、运行，并在结束时保留窗口

REM 切到脚本所在目录
cd /d "%~dp0"

echo [*] 检查 Python...
where python >NUL 2>&1
if %ERRORLEVEL% NEQ 0 (
  echo [!] 未检测到 Python。
  echo     方案A：去 https://www.python.org/downloads/ 安装后，再次双击本脚本
  echo     方案B：使用 run_windows_portable.bat（免安装，會自動準備環境）
  goto END
)

if exist requirements.txt (
  echo [*] 安装依赖（首次会稍慢，可忽略报黄字）...
  python -m pip install -r requirements.txt
)

set "SECRET_KEY=local-dev-secret"
set "PERSIST_BACKEND=sqlite"
set "DATABASE_URL=scores.db"

echo.
echo [*] 启动中... 打开浏览器访问: http://127.0.0.1:5000
echo     （若同 Wi-Fi 想給同學玩，可改用 gunicorn 綁定 0.0.0.0）
echo.

python app.py
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [!] 程序退出时出现錯誤，請上滑查看報錯信息 ^(紅字^)
)

:END
echo.
echo 按任意鍵退出...
pause >NUL
