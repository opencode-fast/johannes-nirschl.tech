// Real, publicly reported quotes. Keep each one word-for-word as the cited report gives it,
// with who said it, where and when. Add new quotes only with a source anyone can check.
// `clip` points at the official recording (the speaker's or organiser's own YouTube upload):
// start and end are seconds into that video, `said` is the wording in the recording, taken
// from its transcript. audio/youtube.js plays that window automatically with the card.
export const quotes = {
  buyMore: {
    who: 'Jensen Huang',
    text: 'The more you buy, the more you save.',
    when: 'NVIDIA GTC keynote, March 2025 (a line he has used since 2018)',
    source: 'https://fortune.com/2025/03/19/nvidia-jensen-gtc-super-bowl-ai-deepseek/',

    clip: { video: 'pKXDVsWZmUU', start: 941, end: 955, channel: 'NVIDIA', when: 'COMPUTEX keynote, Taipei, June 2, 2024',
      said: 'And that’s the reason why you’ve heard me say: the more you buy, the more you save.' },
  },
  ceoMath: {
    who: 'Jensen Huang',
    text: 'CEO math, which is not accurate, but it is correct.',
    when: 'Computex keynote, Taipei, June 2024',
    source: 'https://www.bloomberg.com/news/videos/2024-06-02/nvidia-ceo-touts-ceo-math-during-speech-in-taiwan-video',

    clip: { video: 'pKXDVsWZmUU', start: 963, end: 972, channel: 'NVIDIA', when: 'COMPUTEX keynote, Taipei, June 2, 2024',
      said: 'That’s called CEO math. CEO math is not accurate, but it is correct. The more you buy, the more you save.' },
  },
  pain: {
    who: 'Jensen Huang',
    text: 'I wish upon you ample doses of pain and suffering.',
    when: 'To Stanford students, March 2024',
    source: 'https://www.cnbc.com/2024/03/15/nvidia-ceo-huang-at-stanford-pain-and-suffering-breeds-success.html',

    clip: { video: 'cEg8cOx7UZk', start: 2290, end: 2306.5, channel: 'Stanford SIEPR', when: 'SIEPR Economic Summit, Stanford, March 2024',
      said: 'If I could wish upon you, I don’t know how to do it, but for all of you Stanford students, I wish upon you ample doses of pain and suffering.' },
  },
  toilets: {
    who: 'Jensen Huang',
    text: 'I’ve cleaned more toilets than all of you combined.',
    when: 'Stanford talk, 2024, as widely reported',
    source: 'https://www.businesstoday.in/latest/trends/story/ive-cleaned-more-toilets-than-all-of-you-nvidias-jensen-huang-reveals-philosophy-behind-his-3-trn-firm-436153-2024-07-07',

    clip: { video: 'lXLBTBBil2U', start: 1831, end: 1846, channel: 'Stanford GSB', when: 'View From The Top, Stanford GSB, March 2024',
      said: 'To me, no task is beneath me because, remember, I used to be a dishwasher … and I used to clean toilets. I mean, I cleaned a lot of toilets, I have cleaned more toilets than all of you combined. And some of them, you just can’t unsee.' },
  },
  thirtyDays: {
    who: 'Jensen Huang',
    text: 'Our company is 30 days from going out of business.',
    when: 'NVIDIA’s early unofficial motto, still quoted by Huang',
    source: 'https://fortune.com/2024/02/22/nvidia-ceo-jensen-huang-leadership-advice/',

    clip: { video: '3hptKYix4X8', start: 6549, end: 6565, channel: 'PowerfulJRE', when: 'The Joe Rogan Experience #2422, December 2025',
      said: 'The feeling is no different than the feeling I had this morning when I woke up: that you’re going to be out of business soon. The phrase ‘30 days from going out of business’, I’ve used for 33 years, because you still feel that.' },
  },
  endOfWorld: {
    who: 'Sam Altman',
    text: 'AI will probably most likely lead to the end of the world, but in the meantime, there’ll be great companies.',
    when: '2015, before co-founding OpenAI',
    source: 'https://fortune.com/2023/06/08/sam-altman-openai-chatgpt-worries-15-quotes/',
  },
  melting: {
    who: 'Sam Altman',
    text: 'It’s super fun seeing people love images in ChatGPT but our GPUs are melting.',
    when: 'Post on X, March 2025',
    source: 'https://fortune.com/2025/03/28/sam-altman-chatgpt-gpus-melting-ai-images/',
  },
  politeness: {
    who: 'Sam Altman',
    text: 'Tens of millions of dollars well spent. You never know.',
    when: 'Post on X, April 2025, on the cost of users saying please and thank you',
    source: 'https://www.aol.com/sam-altman-says-please-thank-181152056.html',
  },
  her: {
    who: 'Sam Altman',
    text: 'her',
    when: 'His entire post on X, the day GPT-4o launched, May 13, 2024',
    source: 'https://en.wikipedia.org/wiki/GPT-4o',
    say: 'Her. That was the whole post.',
  },
  ninety: {
    who: 'Dario Amodei',
    text: 'I think we will be there in three to six months, where AI is writing 90% of the code.',
    when: 'Council on Foreign Relations, March 10, 2025',
    source: 'https://www.businessinsider.nl/anthropics-ceo-says-that-in-3-to-6-months-ai-will-be-writing-90-of-the-code-software-developers-were-in-charge-of/',
  },
  geniuses: {
    who: 'Dario Amodei',
    text: 'A country of geniuses in a datacenter.',
    when: 'Essay “Machines of Loving Grace”, October 2024',
    source: 'https://www.darioamodei.com/essay/machines-of-loving-grace',
  },
  demon: {
    who: 'Elon Musk',
    text: 'With artificial intelligence, we are summoning the demon.',
    when: 'MIT AeroAstro Centennial Symposium, October 2014',
    source: 'https://techcrunch.com/2014/10/26/elon-musk-compares-building-artificial-intelligence-to-summoning-the-demon/',
  },
  dance: {
    who: 'Satya Nadella',
    text: 'I want people to know that we made them dance.',
    when: 'Interview with The Verge on the new Bing, February 2023',
    source: 'https://fortune.com/2023/02/10/microsoft-ai-search-bing-compete-google-satya-nadella-made-them-dance/',
  },
  fire: {
    who: 'Sundar Pichai',
    text: 'It is more profound than, I dunno, electricity or fire.',
    when: 'Town hall in San Francisco, January 2018, on AI',
    source: 'https://www.cnbc.com/2018/02/01/google-ceo-sundar-pichai-ai-is-more-important-than-fire-electricity.html',
  },
  english: {
    who: 'Andrej Karpathy',
    text: 'The hottest new programming language is English.',
    when: 'Post on X, January 2023',
    source: 'https://quoteinvestigator.com/2024/10/20/hottest-program/',
  },
}

// Which quote introduces which side quest (by the quest host shown on screen).
export const questQuotes = { jensen: 'pain', sammy: 'melting', dario: 'ninety' }

// Narration: the narrator names the speaker, then reads the line.
export function spoken(q) {
  return q.who + ': ' + (q.say ?? q.text)
}
