import type { DialogueSpeakerConfig, DialogueTurn, VoiceProfile } from "../types/tts";

export const CORE_VOICES: VoiceProfile[] = [
  {
    id: "kore",
    baseVoice: "Kore",
    name: "Kore",
    gender: "Female",
    timbre: "Warm & Articulate",
    register: "Alto",
    useCase: "Narration & News",
    category: "Core",
    recommendedModel: "gemini-3.8-flash-lite-tts",
    description:
      "Balanced mid-range clarity with poised phrasing, ideal for editorial narration, product explainers, and news briefs.",
    defaultStyle: "Warm, articulate, poised editorial narrator",
    auditionText:
      "Precision in voice synthesis begins with natural cadence, subtle breath, and human warmth.",
    avatarUrl: "/src/assets/images/voice_kore_portrait_1795699893642.jpg",
  },
  {
    id: "puck",
    baseVoice: "Puck",
    name: "Puck",
    gender: "Male",
    timbre: "Bright & Expressive",
    register: "Tenor",
    useCase: "Podcasts & Conversational",
    category: "Core",
    recommendedModel: "gemini-3.8-flash-lite-tts",
    description:
      "Upbeat, nimble delivery with natural conversational inflection for co-hosted shows, tutorials, and product demos.",
    defaultStyle: "Bright, engaging, conversational host",
    auditionText:
      "Welcome back to the studio. Today we are exploring how expressive timing transforms spoken scripts.",
    avatarUrl: "/src/assets/images/voice_puck_portrait_1795699894114.jpg",
  },
  {
    id: "charon",
    baseVoice: "Charon",
    name: "Charon",
    gender: "Male",
    timbre: "Deep & Authoritative",
    register: "Baritone",
    useCase: "Documentary & Trailers",
    category: "Core",
    recommendedModel: "gemini-3.8-flash-lite-tts",
    description:
      "Measured low-register authority suited for long-form documentaries, audiobooks, and executive briefings.",
    defaultStyle: "Deep, unhurried, authoritative documentary narrator",
    auditionText:
      "Across decades of acoustic research, one truth remained constant: listeners trust a voice that takes its time.",
    avatarUrl: "/src/assets/images/voice_charon_portrait_1795699895198.jpg",
  },
  {
    id: "fenrir",
    baseVoice: "Fenrir",
    name: "Fenrir",
    gender: "Male",
    timbre: "Resonant & Grounded",
    register: "Bass-Baritone",
    useCase: "Storytelling & Film",
    category: "Core",
    recommendedModel: "gemini-3.8-flash-lite-tts",
    description:
      "Rich, textured presence with natural gravitas for dramatic fiction, atmospheric monologues, and brand films.",
    defaultStyle: "Resonant, grounded, cinematic storyteller",
    auditionText:
      "The rain had barely cleared the harbor when the first beacon flickered on across the dark water.",
    avatarUrl: "/src/assets/images/voice_fenrir_portrait_1795699893863.jpg",
  },
  {
    id: "zephyr",
    baseVoice: "Zephyr",
    name: "Zephyr",
    gender: "Female",
    timbre: "Crisp & Airy",
    register: "Soprano",
    useCase: "Assistants & Wellness",
    category: "Core",
    recommendedModel: "gemini-3.8-flash-lite-tts",
    description:
      "Clean, luminous diction with gentle pacing suited for guided reflections, interactive assistants, and bright promos.",
    defaultStyle: "Crisp, serene, luminous vocal delivery",
    auditionText:
      "Take a quiet breath in, let your shoulders drop, and focus on the rhythm of a single clear sentence.",
    avatarUrl: "/src/assets/images/voice_zephyr_portrait_1795699895207.jpg",
  },
];

export const CHARACTER_VOICES: VoiceProfile[] = [
  {
    id: "char_clara_doc",
    baseVoice: "Kore",
    name: "Clara",
    gender: "Female",
    timbre: "British RP · Poised",
    register: "Alto",
    useCase: "Nature & Art Documentary",
    category: "Narration",
    accentTone: "slate",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Refined British Received Pronunciation with calm curiosity and measured pacing for wildlife, museum, and history films.",
    defaultStyle:
      "Poised British RP documentary narrator, calm, intelligent, understated warmth",
    auditionText:
      "Beneath the winter canopy, the forest waits in quiet suspension until the first thaw.",
  },
  {
    id: "char_marcus_trailer",
    baseVoice: "Charon",
    name: "Marcus",
    gender: "Male",
    timbre: "Gravelly · Dramatic",
    register: "Deep Bass",
    useCase: "Cinema & Game Trailers",
    category: "Characters",
    accentTone: "ink",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Commanding theatrical bass with deliberate dramatic pauses built for action trailers, game teasers, and epic openings.",
    defaultStyle:
      "Deep, gravelly, dramatic movie trailer announcer with slow commanding pauses",
    auditionText:
      "Every empire leaves a shadow. <breath> This autumn, the silence ends.",
  },
  {
    id: "char_nora_audiobook",
    baseVoice: "Zephyr",
    name: "Nora",
    gender: "Female",
    timbre: "Intimate · Fireside",
    register: "Soft Soprano",
    useCase: "Literary Fiction",
    category: "Narration",
    accentTone: "bronze",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Warm, close-mic literary storyteller who brings quiet intimacy and gentle emotional nuance to novels and memoirs.",
    defaultStyle:
      "Intimate, gentle, fireside audiobook storyteller with soft warmth and unhurried rhythm",
    auditionText:
      "She kept the brass key inside an old cedar box, wrapped in a letter she never meant to send.",
  },
  {
    id: "char_julian_noir",
    baseVoice: "Fenrir",
    name: "Julian",
    gender: "Male",
    timbre: "Raspy · 1940s Noir",
    register: "Baritone",
    useCase: "Detective & Mystery Fiction",
    category: "Characters",
    accentTone: "stone",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Dry, world-weary hardboiled detective persona with low smoky cadence for noir audio dramas and mystery games.",
    defaultStyle:
      "Low, raspy 1940s noir detective monologue, dry, cynical, unhurried",
    auditionText:
      "It was past midnight on Fourth Street, and the neon sign outside my window knew more about trouble than I did.",
  },
  {
    id: "char_maya_podcast",
    baseVoice: "Kore",
    name: "Maya",
    gender: "Female",
    timbre: "Upbeat · Engaging",
    register: "Bright Alto",
    useCase: "Morning Shows & Podcasts",
    category: "Conversational",
    accentTone: "indigo",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Lively, smiling podcast host energy with crisp transitions and natural conversational spontaneity.",
    defaultStyle:
      "Upbeat, bright, enthusiastic morning podcast host with lively conversational energy",
    auditionText:
      "Okay, before we jump into today's main story, <laugh> you have to hear what happened in the studio this morning!",
  },
  {
    id: "char_leo_keynote",
    baseVoice: "Puck",
    name: "Leo",
    gender: "Male",
    timbre: "Crisp · Visionary",
    register: "Tenor",
    useCase: "Product Launches & Keynotes",
    category: "Broadcast",
    accentTone: "slate",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Clean, confident executive presenter crafted for product launch films, investor walkthroughs, and startup demos.",
    defaultStyle:
      "Crisp, confident, visionary tech keynote speaker with clean modern pacing",
    auditionText:
      "Today, we are rethinking how creators shape spoken audio—starting with zero friction from script to master.",
  },
  {
    id: "char_atlas_fantasy",
    baseVoice: "Fenrir",
    name: "Atlas",
    gender: "Male",
    timbre: "Mythic · Theatrical",
    register: "Bass-Baritone",
    useCase: "RPG Lore & Worldbuilding",
    category: "Characters",
    accentTone: "bronze",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Ancient, resonant fantasy chronicler suited for tabletop RPG intros, mythic prologues, and wise elder NPCs.",
    defaultStyle:
      "Ancient, booming, theatrical fantasy lore keeper telling mythic legends",
    auditionText:
      "Long before the iron citadels rose from the ash, the old kings swore an oath beneath the twin moons.",
  },
  {
    id: "char_evelyn_luxury",
    baseVoice: "Zephyr",
    name: "Evelyn",
    gender: "Female",
    timbre: "Velvety · Editorial",
    register: "Mezzo-Soprano",
    useCase: "Luxury & Design Films",
    category: "Broadcast",
    accentTone: "stone",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Minimalist, unhurried elegance with sculpted consonants ideal for horology, architecture, and luxury brand spots.",
    defaultStyle:
      "Poised, velvety, unhurried luxury brand film narrator with refined elegance",
    auditionText:
      "Designed without excess. Crafted to endure in silence as effortlessly as in motion.",
  },
  {
    id: "char_victor_news",
    baseVoice: "Charon",
    name: "Victor",
    gender: "Male",
    timbre: "Crisp · Broadcast",
    register: "Baritone",
    useCase: "Evening News & Briefings",
    category: "Broadcast",
    accentTone: "ink",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Objective, steady, authoritative broadcast journalism cadence tailored for daily briefings and market updates.",
    defaultStyle:
      "Crisp, objective, authoritative evening news anchor with steady cadence",
    auditionText:
      "Good evening. Global shipping corridors reported record throughput this quarter following automated port upgrades.",
  },
  {
    id: "char_sora_meditation",
    baseVoice: "Zephyr",
    name: "Sora",
    gender: "Female",
    timbre: "Serene · Whisper-Soft",
    register: "Soft Soprano",
    useCase: "Sleep & Mindfulness",
    category: "Wellness",
    accentTone: "sage",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Slow, soothing vocal warmth with gentle breath pauses designed for guided meditation, breathwork, and sleep stories.",
    defaultStyle:
      "Whisper-soft, serene, slow-paced mindfulness instructor with soothing calm",
    auditionText:
      "Let the noise of the afternoon fade into the background. <breath> Notice how still the room feels right now.",
  },
  {
    id: "char_liam_support",
    baseVoice: "Puck",
    name: "Liam",
    gender: "Male",
    timbre: "Warm · Reassuring",
    register: "Tenor",
    useCase: "Onboarding & Voice Agents",
    category: "Conversational",
    accentTone: "sage",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Friendly, patient, clear conversational voice built for interactive assistants, tutorials, and customer concierge flows.",
    defaultStyle:
      "Warm, patient, helpful customer concierge with clear reassuring articulation",
    auditionText:
      "No problem at all—I have updated your reservation and sent the confirmation straight to your inbox.",
  },
  {
    id: "char_elena_thriller",
    baseVoice: "Kore",
    name: "Elena",
    gender: "Female",
    timbre: "Hushed · Tense",
    register: "Alto",
    useCase: "Suspense & True Crime",
    category: "Characters",
    accentTone: "ink",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Quiet, taut narrative delivery that builds atmosphere for psychological thrillers, true-crime podcasts, and horror tales.",
    defaultStyle:
      "Hushed, tense, mysterious psychological thriller narrator building quiet dread",
    auditionText:
      "The recording stopped at 2:14 a.m. <breath> Nobody in the control room remembers pressing pause.",
  },
  {
    id: "char_dante_sports",
    baseVoice: "Puck",
    name: "Dante",
    gender: "Male",
    timbre: "Punchy · High-Energy",
    register: "Tenor",
    useCase: "Sports & Event Hype",
    category: "Broadcast",
    accentTone: "indigo",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Fast-paced, high-impact stadium energy for highlight reels, esports intros, and athletic brand campaigns.",
    defaultStyle:
      "High-energy, punchy, urgent sports promo announcer with rapid momentum",
    auditionText:
      "Three seconds on the clock, one lane open, and everything on the line right here tonight!",
  },
  {
    id: "char_aria_scifi",
    baseVoice: "Zephyr",
    name: "Aria",
    gender: "Female",
    timbre: "Composed · Futuristic",
    register: "Soprano",
    useCase: "Sci-Fi AI & HUD Systems",
    category: "Characters",
    accentTone: "indigo",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Ultra-clean, tranquil synthetic poise tailored for spacecraft navigation systems, sci-fi games, and telemetry readouts.",
    defaultStyle:
      "Precise, composed, calm futuristic spacecraft AI interface with clean diction",
    auditionText:
      "Orbital trajectory stabilized. Cabin pressure nominal across all forward decks.",
  },
  {
    id: "char_vance_professor",
    baseVoice: "Charon",
    name: "Dr. Vance",
    gender: "Male",
    timbre: "Articulate · Scholarly",
    register: "Baritone",
    useCase: "E-Learning & Science Explainers",
    category: "Narration",
    accentTone: "slate",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Engaging university lecturer cadence that makes complex technical, historical, and scientific concepts clear and memorable.",
    defaultStyle:
      "Articulate, engaging, thoughtful university science professor explaining ideas clearly",
    auditionText:
      "Think of a sound wave not as a single line, but as pressure ripples traveling across a crowded room.",
  },
  {
    id: "char_chloe_comedy",
    baseVoice: "Kore",
    name: "Chloe",
    gender: "Female",
    timbre: "Playful · Dry Wit",
    register: "Alto",
    useCase: "Comedy & Social Shorts",
    category: "Conversational",
    accentTone: "bronze",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Quick-witted, expressive timing with wry comedic inflection for creator commentary, skits, and lively explainers.",
    defaultStyle:
      "Playful, quick-witted, expressive conversational voice with dry humor",
    auditionText:
      "Apparently reading the instruction manual first saves two hours. <laugh> Good to know for next time.",
  },
  {
    id: "char_rowan_folk",
    baseVoice: "Fenrir",
    name: "Rowan",
    gender: "Male",
    timbre: "Earthy · Rustic",
    register: "Baritone",
    useCase: "Americana & Heritage Stories",
    category: "Narration",
    accentTone: "sage",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Warm, weathered, unhurried storytelling voice well-suited for regional history, outdoor brands, and folk tales.",
    defaultStyle:
      "Earthy, warm, unhurried rural storyteller with gentle acoustic cadence",
    auditionText:
      "You could always tell when October arrived in the valley by the smell of woodsmoke drifting over the creek.",
  },
  {
    id: "char_toby_animated",
    baseVoice: "Puck",
    name: "Toby",
    gender: "Male",
    timbre: "Bouncy · Curious",
    register: "Light Tenor",
    useCase: "Animation & Kids Stories",
    category: "Characters",
    accentTone: "stone",
    recommendedModel: "gemini-3.8-flash-tts",
    isCharacter: true,
    description:
      "Bright, wide-eyed expressive character voice full of playful curiosity for animated shorts and children's adventures.",
    defaultStyle:
      "Bouncy, cheerful, expressive animated sidekick character with playful curiosity",
    auditionText:
      "Wait a second—did that map just glow? <gasp> Come on, let us see where the tunnel goes!",
  },
];

export const STUDIO_VOICES: VoiceProfile[] = [
  ...CORE_VOICES,
  ...CHARACTER_VOICES,
];

export const STYLE_PRESETS: Array<{ label: string; prompt: string }> = [
  { label: "Natural", prompt: "" },
  {
    label: "Motivational",
    prompt:
      "Inspiring, passionate motivational speaker with rising cadence, uplifting conviction, and bold emphasis",
  },
  { label: "News Anchor", prompt: "Clear, crisp, authoritative broadcast news anchor" },
  { label: "Storyteller", prompt: "Warm, intimate, unhurried audiobook storyteller" },
  { label: "Documentary", prompt: "Measured, cinematic, thoughtful documentary narration" },
  { label: "Conversational", prompt: "Relaxed, friendly, natural everyday conversation" },
  { label: "Guided Calm", prompt: "Soft, unhurried, soothing mindfulness guide" },
  { label: "Energetic", prompt: "Upbeat, confident, crisp commercial presenter" },
  {
    label: "Dramatic",
    prompt:
      "Theatrical, emotionally charged dramatic delivery with poignant pauses and dynamic range",
  },
  {
    label: "Movie Trailer",
    prompt: "Deep, resonant, intense cinema trailer voice with slow dramatic gravity",
  },
  {
    label: "Suspenseful",
    prompt: "Low, tense, hushed thriller tone with deliberate pacing and quiet anticipation",
  },
  {
    label: "Whispered",
    prompt: "Soft, breathy close-mic whisper, intimate and quiet",
  },
  {
    label: "Cheerful",
    prompt: "Warm, smiling, bright and enthusiastic tone full of genuine positivity",
  },
  {
    label: "Empathetic",
    prompt: "Gentle, compassionate, reassuring voice with sincere warmth and care",
  },
  {
    label: "Radio Host",
    prompt: "Smooth, velvety late-night radio host with relaxed charisma and crisp diction",
  },
  {
    label: "Academic",
    prompt: "Clear, articulate university lecturer with structured pacing and thoughtful precision",
  },
  {
    label: "Sarcastic",
    prompt: "Dry, deadpan, playfully wry delivery with subtle ironic inflection",
  },
  {
    label: "Sports Hype",
    prompt: "Electric, fast-paced play-by-play commentator energy with surging excitement",
  },
  {
    label: "Urgent",
    prompt: "Brisk, focused, high-stakes breaking alert delivery with sharp clarity",
  },
  {
    label: "Poetic",
    prompt: "Lyrical, reflective, rhythmic cadence with soft emotional resonance",
  },
];

export const SAMPLE_SCRIPTS: Array<{ title: string; style: string; text: string }> = [
  {
    title: "Audiobook Opening",
    style: "Warm, intimate, unhurried audiobook storyteller",
    text: "At five in the morning, the observatory dome rotated slowly against a slate-blue sky. Elena checked the glass plate one last time, listening to the quiet hum of gears that had measured starlight for eighty years.",
  },
  {
    title: "Keynote Rally",
    style:
      "Inspiring, passionate motivational speaker with rising cadence, uplifting conviction, and bold emphasis",
    text: "Every breakthrough you admire started as an ordinary Tuesday where someone refused to quit. Do not wait for perfect conditions—step forward with what you have, build momentum, and let your consistency rewrite the odds.",
  },
  {
    title: "Broadcast Brief",
    style: "Clear, crisp, authoritative broadcast news anchor",
    text: "Good morning. Clean-grid storage capacity crossed a new milestone this quarter, with coastal microgrids delivering forty percent faster peak response times across three regional corridors.",
  },
  {
    title: "Product Film",
    style: "Measured, cinematic, thoughtful documentary narration",
    text: "Crafted from a single block of brushed aluminum, every curve serves an acoustic purpose. Less resonance where you do not want it, and pure clarity everywhere else.",
  },
  {
    title: "Expressive Cue Demo",
    style: "Bright, engaging, conversational host",
    text: "Wait, did you hear that? <gasp> I honestly thought the mixing desk was unplugged! <laugh> Let us run that take one more time from the top. <breath>",
  },
];

export interface DialoguePreset {
  title: string;
  speakers: [DialogueSpeakerConfig, DialogueSpeakerConfig];
  turns: DialogueTurn[];
}

export const DIALOGUE_PRESETS: DialoguePreset[] = [
  {
    title: "Tech Podcast Intro",
    speakers: [
      {
        id: "A",
        speaker: "Alex",
        voiceName: "Puck",
        style: "Enthusiastic, bright podcast host",
      },
      {
        id: "B",
        speaker: "Kore",
        voiceName: "Kore",
        style: "Curious, articulate co-host",
      },
    ],
    turns: [
      {
        id: "t1",
        speakerId: "A",
        text: "Welcome back to Soundstage! <breath> Today we are unpacking how real-time speech synthesis actually captures room tone and pacing.",
      },
      {
        id: "t2",
        speakerId: "B",
        text: "That's right, |yeah| people think it's just pronunciation, when half of believability is when a speaker pauses or laughs.",
      },
      {
        id: "t3",
        speakerId: "A",
        text: "|mhm| Exactly. Once you hear a natural breath before a punchline, <laugh> you cannot go back to flat robotic reads.",
      },
    ],
  },
  {
    title: "Documentary Interview",
    speakers: [
      {
        id: "A",
        speaker: "Charon",
        voiceName: "Charon",
        style: "Thoughtful, measured documentary interviewer",
      },
      {
        id: "B",
        speaker: "Zephyr",
        voiceName: "Zephyr",
        style: "Reflective, precise marine acoustic researcher",
      },
    ],
    turns: [
      {
        id: "d1",
        speakerId: "A",
        text: "When you lowered the hydrophone three hundred meters below the shelf, what did you expect to hear?",
      },
      {
        id: "d2",
        speakerId: "B",
        text: "Honestly, complete silence. <breath> Instead, the entire basin sounded like a distant city at dusk.",
      },
    ],
  },
  {
    title: "Noir Radio Mystery",
    speakers: [
      {
        id: "A",
        speaker: "Julian",
        voiceName: "Fenrir",
        style: "Low, raspy 1940s noir detective monologue, dry and world-weary",
      },
      {
        id: "B",
        speaker: "Elena",
        voiceName: "Kore",
        style: "Hushed, mysterious, tense late-night caller",
      },
    ],
    turns: [
      {
        id: "n1",
        speakerId: "A",
        text: "You called my office at two in the morning, <breath> and you didn't leave a name. That usually means trouble.",
      },
      {
        id: "n2",
        speakerId: "B",
        text: "If I told you my name over this line, detective, neither of us would make it to breakfast.",
      },
    ],
  },
];
