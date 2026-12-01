import { Config } from "@remotion/cli/config";

// Use the installed Google Chrome instead of downloading a separate headless browser.
Config.setBrowserExecutable("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
Config.setChromeMode("chrome-for-testing");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
