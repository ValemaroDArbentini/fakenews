@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

:: === КОНФИГУРАЦИЯ ===
set PROJECT_NAME=fakenews
set COMPOSE_FILE=docker-compose.yml
set ENV_FILE=.env
set DC=docker compose --env-file %ENV_FILE% -p %PROJECT_NAME% -f %COMPOSE_FILE%

:: .env обязателен: создаём из примера при первом запуске
if not exist "%ENV_FILE%" (
  copy /Y .env.example "%ENV_FILE%" >nul
  echo Создан %ENV_FILE% из .env.example. Проверьте пароли и при необходимости поправьте.
  pause
)

:: Быстрые команды без меню: docker.bat up ^| down ^| logs ^| status ^| reset
if /I "%~1"=="up"     goto up
if /I "%~1"=="down"   goto down
if /I "%~1"=="logs"   goto logs
if /I "%~1"=="status" goto status
if /I "%~1"=="reset"  goto reset

:menu
cls
echo ===========================================
echo    Docker-меню управления проектом: %PROJECT_NAME%
echo ===========================================
echo.
echo    [1] Build          - Сборка образов
echo    [2] Up             - Сборка и запуск (http://localhost:8080)
echo    [3] Down           - Остановка и удаление контейнеров
echo    [4] Stop           - Только остановка
echo    [5] Restart        - Перезапуск
echo    [6] Logs           - Просмотр логов
echo    [7] Reset DB       - Удалить контейнеры И базу (чистый старт)
echo    [8] Restart UI     - Пересобрать и перезапустить только UI
echo    [9] Status         - Статус контейнеров
echo    [0] Выход
echo.
set /p choice=Ваш выбор: 

if "!choice!"=="1" goto build
if "!choice!"=="2" goto up
if "!choice!"=="3" goto down
if "!choice!"=="4" goto stop
if "!choice!"=="5" goto restart
if "!choice!"=="6" goto logs
if "!choice!"=="7" goto reset
if "!choice!"=="8" goto restart_ui
if "!choice!"=="9" goto status
if "!choice!"=="0" goto end

echo Неверный ввод. Попробуйте снова.
pause
goto menu

:build
echo [Docker] Сборка образов...
%DC% build
goto done

:up
echo [Docker] Сборка и запуск контейнеров...
%DC% up --build -d
echo.
echo Игра:    http://localhost:8080
echo Swagger: http://localhost:8081/swagger
goto done

:down
echo [Docker] Остановка и удаление контейнеров...
%DC% down
goto done

:stop
echo [Docker] Остановка контейнеров...
%DC% stop
goto done

:restart
echo [Docker] Перезапуск контейнеров...
%DC% down
%DC% up -d
goto done

:logs
echo [Docker] Логи контейнеров (Ctrl+C для выхода)...
%DC% logs -f
goto done

:reset
echo [Docker] Удаление контейнеров и тома базы данных...
%DC% down -v
goto done

:restart_ui
echo [Docker] Пересборка и перезапуск UI...
%DC% up -d --build --no-deps ui
goto done

:status
echo [Docker] Статус контейнеров:
%DC% ps
goto done

:done
if not "%~1"=="" exit /b
pause
goto menu

:end
echo До встречи, Ваше Превосходительство.
exit /b
