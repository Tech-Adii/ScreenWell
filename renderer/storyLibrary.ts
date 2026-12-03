import catalog from '../shared/stories.json';
import audio from '../shared/story-audio.json';

export const storyLanguages = {
  en: 'English',
  hi: 'हिन्दी · Hindi',
  kn: 'ಕನ್ನಡ · Kannada',
} as const;
export type StoryLanguage = keyof typeof storyLanguages;

export const storyCategories = {
  any: 'Surprise me · any category',
  moral: 'Moral stories',
  krishna: 'Krishna stories',
  epic: 'Mahabharata',
  purana: 'Puranas',
} as const;
export type StoryCategory = keyof typeof storyCategories;

type Narration = { file: string; seconds: number };
const recordings: Record<string, Record<StoryLanguage, Narration>> = audio;

export function storiesFor(language: StoryLanguage, category: StoryCategory) {
  return catalog
    .filter((story) => category === 'any' || story.category === category)
    .map((story) => ({
      id: story.id,
      source: story.source,
      ...story.translations[language],
      ...recordings[story.id][language],
    }));
}
