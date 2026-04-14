export const locales = ['zh', 'ja', 'en'] as const;
export type Locale = (typeof locales)[number];

// 开发阶段中文，上线改 'ja'
export const defaultLocale: Locale = 'zh';
