import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
const exe =
  process.env.BRAVE_PATH || 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'
export const launch = () =>
  chromium.launch({ headless: true, executablePath: existsSync(exe) ? exe : undefined })
export const url = process.env.ATLAS_URL || 'http://127.0.0.1:4173/'
