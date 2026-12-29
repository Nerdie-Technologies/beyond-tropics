'use client'

/** The browser's own translator. Runs on the device: nothing is sent anywhere. */
type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available'
type Monitor = { addEventListener(type: 'downloadprogress', listener: (event: { loaded: number }) => void): void }
type TranslatorApi = {
  availability(pair: { sourceLanguage: string; targetLanguage: string }): Promise<Availability>
  create(options: { sourceLanguage: string; targetLanguage: string; monitor?: (monitor: Monitor) => void }): Promise<{ translate(text: string): Promise<string> }>
}
type DetectorApi = {
  availability(): Promise<Availability>
  create(options?: { monitor?: (monitor: Monitor) => void }): Promise<{ detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]> }>
}

export const CHAT_LANGUAGES = [
  ['en', 'English'], ['ms', 'Bahasa Melayu'], ['zh', '中文'], ['ta', 'தமிழ்'], ['id', 'Bahasa Indonesia'], ['ar', 'العربية'], ['ja', '日本語'],
  ['ko', '한국어'], ['th', 'ไทย'], ['vi', 'Tiếng Việt'], ['hi', 'हिन्दी'], ['fr', 'Français'], ['de', 'Deutsch'], ['es', 'Español'], ['ru', 'Русский'],
] as const

const api = () => globalThis as unknown as { Translator?: TranslatorApi; LanguageDetector?: DetectorApi }
export const canTranslate = () => Boolean(api().Translator && api().LanguageDetector)

/** The browser wants a tap before it downloads a language. */
export class NeedsTap extends Error {}

let detector: ReturnType<DetectorApi['create']> | undefined
const translators = new Map<string, ReturnType<TranslatorApi['create']>>()

const isTapError = (error: unknown) => error instanceof DOMException && error.name === 'NotAllowedError'

/** Null when the text is already in that language or cannot be translated. */
export async function translateText(text: string, target: string, onProgress: (percent: number) => void): Promise<string | null> {
  const { Translator, LanguageDetector } = api()
  if (!Translator || !LanguageDetector) return null
  const monitor = (source: Monitor) => source.addEventListener('downloadprogress', (event) => onProgress(Math.round(event.loaded * 100)))
  try {
    detector ??= LanguageDetector.create({ monitor })
    const [best] = await (await detector).detect(text)
    const source = best?.detectedLanguage.split('-')[0]
    if (!best || !source || source === 'und' || best.confidence < 0.4 || source === target) return null
    const pair = `${source}>${target}`
    if (!translators.has(pair)) {
      if (await Translator.availability({ sourceLanguage: source, targetLanguage: target }) === 'unavailable') return null
      translators.set(pair, Translator.create({ sourceLanguage: source, targetLanguage: target, monitor }))
    }
    return await (await translators.get(pair)!.catch((error) => {
      translators.delete(pair)
      throw error
    })).translate(text)
  } catch (error) {
    if (detector) await detector.catch(() => { detector = undefined })
    if (isTapError(error)) throw new NeedsTap()
    throw error
  }
}
