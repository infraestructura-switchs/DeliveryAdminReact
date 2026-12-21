import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { uiTranslations } from '../app/navigation'

type Language = 'es' | 'en'
const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void; t: (s: string) => string }>({
  language: 'es', setLanguage: () => {}, t: s => s,
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('es')
  const t = (s: string) => language === 'en' ? (uiTranslations[s] ?? s) : s
  return <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)
