@echo off
echo ========================================
echo   شركة الشحن والتغليف المتقدمة
echo   Packaging Company Website Setup
echo ========================================
echo.

echo Checking if Node.js is installed...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo Node.js is not installed!
    echo Please install Node.js from: https://nodejs.org/
    echo After installation, run this script again.
    pause
    exit /b 1
)

echo Node.js is installed!
echo Installing dependencies...
npm install

if %errorlevel% neq 0 (
    echo Failed to install dependencies!
    pause
    exit /b 1
)

echo.
echo Creating .env file from example...
if not exist .env (
    copy .env.example .env
    echo .env file created! Please edit it with your settings.
) else (
    echo .env file already exists.
)

echo.
echo ========================================
echo Setup complete! 
echo.
echo To start the website:
echo   npm start
echo.
echo The website will be available at:
echo   http://localhost:3000
echo ========================================
pause
