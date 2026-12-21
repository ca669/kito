// German dictionary, split by area so translations can be edited side by side.
import type { Dictionary } from '../i18n'
import calendar from './de/calendar'
import cli from './de/cli'
import components from './de/components'
import core from './de/core'
import platform from './de/platform'
import settings from './de/settings'
import views from './de/views'

const parts = [components, settings, calendar, views, platform, core, cli]
const de: Dictionary = {
  strings: Object.assign({}, ...parts.map((p) => p.strings)),
  plurals: Object.assign({}, ...parts.map((p) => p.plurals)),
}
export default de
