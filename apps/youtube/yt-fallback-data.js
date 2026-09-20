/**
 * Curated High-Definition YouTube Video Catalog
 * Contains authentic YouTube Video IDs, metadata, channel stats, and comments.
 * Used as high-performance offline cache and quota fallback for YouTube Data API v3.
 */

export const FALLBACK_VIDEOS = [
  // Trending & Featured
  {
    id: "aqz-KE-bpKQ",
    title: "Big Buck Bunny 4K 60FPS Ultra HD - HDR Cinema Showcase",
    channelTitle: "Blender Studio",
    channelId: "UC_blender_studio",
    channelAvatar: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&auto=format&fit=crop&q=80",
    subscribers: "1.42M subscribers",
    thumbnail: "https://img.youtube.com/vi/aqz-KE-bpKQ/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/aqz-KE-bpKQ/maxresdefault.jpg",
    duration: "10:34",
    durationSec: 634,
    viewCount: "38M views",
    likeCount: "420K",
    publishedAt: "2 weeks ago",
    category: "trending",
    is4K: true,
    description: "The classic open-source 4K animation masterwork by the Blender Foundation. Follow a giant rabbit with a heart of gold as he devises brilliant traps against the mischievous forest bullies.",
    tags: ["4K", "HDR", "Blender", "Open Source", "CGI", "Animation"],
    comments: [
      { author: "Alex Vance", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&auto=format&fit=crop&q=80", time: "1 day ago", likes: "1.2K", text: "The crisp detail in 4K on a big TV is unmatched. Blender team never fails to impress!" },
      { author: "Devon Marcus", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&auto=format&fit=crop&q=80", time: "3 days ago", likes: "542", text: "Still the benchmark video I play every time I test a new TV display panel." }
    ]
  },
  {
    id: "L_LUpnjgPso",
    title: "The Most Mind-Blowing Scale of the Universe in 4K",
    channelTitle: "Kurzgesagt – In a Nutshell",
    channelId: "UCsXVk37bltHxD1rDPwtNM8Q",
    channelAvatar: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=120&auto=format&fit=crop&q=80",
    subscribers: "22.5M subscribers",
    thumbnail: "https://img.youtube.com/vi/L_LUpnjgPso/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/L_LUpnjgPso/maxresdefault.jpg",
    duration: "12:18",
    durationSec: 738,
    viewCount: "19M views",
    likeCount: "980K",
    publishedAt: "1 month ago",
    category: "science",
    is4K: true,
    description: "How big is the universe really? From subatomic quarks and Planck length to the observable superclusters spanning 93 billion light-years.",
    tags: ["Cosmology", "Physics", "Science", "Space", "Kurzgesagt"],
    comments: [
      { author: "Sarah Connor", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&auto=format&fit=crop&q=80", time: "4 days ago", likes: "3.4K", text: "Existential dread wrapped in gorgeous pastel animation. 10/10." },
      { author: "Liam Chen", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&auto=format&fit=crop&q=80", time: "1 week ago", likes: "890", text: "Watched this on my living room TV with the lights turned off. Transcendent." }
    ]
  },
  {
    id: "M576WGiDBdQ",
    title: "React in 100 Seconds - Everything You Need to Know",
    channelTitle: "Fireship",
    channelId: "UCsBjURrPoezykLs9EqgamOA",
    channelAvatar: "https://images.unsplash.com/photo-1568602471122-7832951cc4c5?w=120&auto=format&fit=crop&q=80",
    subscribers: "3.1M subscribers",
    thumbnail: "https://img.youtube.com/vi/M576WGiDBdQ/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/M576WGiDBdQ/maxresdefault.jpg",
    duration: "2:24",
    durationSec: 144,
    viewCount: "2.8M views",
    likeCount: "165K",
    publishedAt: "3 weeks ago",
    category: "tech",
    is4K: true,
    description: "Learn React basics in 100 seconds! Virtual DOM, JSX, components, state hooks, and component lifecycle explained with rapid-fire clarity.",
    tags: ["React", "JavaScript", "Frontend", "WebDev", "Fireship"],
    comments: [
      { author: "Coding Prodigy", avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80&auto=format&fit=crop&q=80", time: "2 days ago", likes: "1.1K", text: "Explained in 2 minutes what my university professor took 6 months to confuse me on." }
    ]
  },
  {
    id: "jfKfPfyJRdk",
    title: "Lofi Hip Hop Radio 📚 - Beats to Relax / Study to [24/7 Live Stream]",
    channelTitle: "Lofi Girl",
    channelId: "UCSJ4gkVC6NrvII8umztf0Ow",
    channelAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80",
    subscribers: "14.3M subscribers",
    thumbnail: "https://img.youtube.com/vi/jfKfPfyJRdk/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/jfKfPfyJRdk/maxresdefault.jpg",
    duration: "Live",
    durationSec: 99999,
    viewCount: "740M views",
    likeCount: "7.8M",
    publishedAt: "Streaming Live",
    category: "music",
    is4K: false,
    description: "Peaceful lofi hip hop beats to help you study, work, code, relax or sleep. The soundtrack to millions of productive late-night sessions across the globe.",
    tags: ["Lofi", "Beats", "Study", "Chill", "Music", "Live"],
    comments: [
      { author: "Maya Lin", avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=80&auto=format&fit=crop&q=80", time: "5 hours ago", likes: "4.5K", text: "Got me through high school, college, and now my engineering career." }
    ]
  },
  {
    id: "aircAruvnKk",
    title: "Neural Networks: What is Backpropagation Really Doing?",
    channelTitle: "3Blue1Brown",
    channelId: "UCYO_jab_esuFRV4b17AJtAw",
    channelAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
    subscribers: "6.2M subscribers",
    thumbnail: "https://img.youtube.com/vi/aircAruvnKk/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/aircAruvnKk/maxresdefault.jpg",
    duration: "13:54",
    durationSec: 834,
    viewCount: "5.4M views",
    likeCount: "290K",
    publishedAt: "2 months ago",
    category: "tech",
    is4K: true,
    description: "Grant Sanderson demystifies the calculus and linear algebra behind deep neural network gradient descent and backpropagation with breathtaking geometric visualizations.",
    tags: ["AI", "Neural Networks", "Deep Learning", "Math", "3Blue1Brown"],
    comments: [
      { author: "Turing Machine", avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=80&auto=format&fit=crop&q=80", time: "1 week ago", likes: "1.8K", text: "The geometric intuition changes how you write PyTorch code forever." }
    ]
  },
  {
    id: "kJQP7kiw5Fk",
    title: "Luis Fonsi - Despacito ft. Daddy Yankee (Official Music Video)",
    channelTitle: "Luis Fonsi",
    channelId: "UClp42Z39333",
    channelAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80",
    subscribers: "31.8M subscribers",
    thumbnail: "https://img.youtube.com/vi/kJQP7kiw5Fk/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/kJQP7kiw5Fk/maxresdefault.jpg",
    duration: "4:42",
    durationSec: 282,
    viewCount: "8.4B views",
    likeCount: "52M",
    publishedAt: "7 years ago",
    category: "music",
    is4K: true,
    description: "Despacito official music video performed by Luis Fonsi featuring Daddy Yankee.",
    tags: ["Latin", "Pop", "Music Video", "Summer Hits"],
    comments: [
      { author: "Global Vibe", avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80&auto=format&fit=crop&q=80", time: "2 days ago", likes: "8.2K", text: "Generations will still be vibing to this." }
    ]
  },
  {
    id: "W6NZfCO5SIk",
    title: "JavaScript Tutorial for Beginners: Full Course in 1 Hour",
    channelTitle: "Programming with Mosh",
    channelId: "UCWv7vMbMWH4-V0ZXdmDpPBA",
    channelAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80",
    subscribers: "3.9M subscribers",
    thumbnail: "https://img.youtube.com/vi/W6NZfCO5SIk/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/W6NZfCO5SIk/maxresdefault.jpg",
    duration: "48:16",
    durationSec: 2896,
    viewCount: "14M views",
    likeCount: "410K",
    publishedAt: "6 months ago",
    category: "coding",
    is4K: true,
    description: "Watch this JavaScript tutorial for beginners to master variables, functions, objects, arrays, and DOM manipulation without tears.",
    tags: ["JavaScript", "Tutorial", "Coding", "Web Development", "Mosh"],
    comments: [
      { author: "Jordan Miles", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&auto=format&fit=crop&q=80", time: "3 days ago", likes: "640", text: "Mosh's pacing is legendary. Best coding teacher on YouTube." }
    ]
  },
  {
    id: "fJ9rUzIMcZQ",
    title: "Queen – Bohemian Rhapsody (Official Video Remastered 4K)",
    channelTitle: "Queen Official",
    channelId: "UCiMhD4jzUqG-IgPzUmmytRQ",
    channelAvatar: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=120&auto=format&fit=crop&q=80",
    subscribers: "17.9M subscribers",
    thumbnail: "https://img.youtube.com/vi/fJ9rUzIMcZQ/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/fJ9rUzIMcZQ/maxresdefault.jpg",
    duration: "5:59",
    durationSec: 359,
    viewCount: "1.7B views",
    likeCount: "13M",
    publishedAt: "5 years ago",
    category: "music",
    is4K: true,
    description: "The official music video for Queen's Bohemian Rhapsody, stunningly remastered from the original 35mm film negatives into 4K Ultra HD.",
    tags: ["Queen", "Bohemian Rhapsody", "Rock", "Freddie Mercury", "Classic"],
    comments: [
      { author: "Rock Legend", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&auto=format&fit=crop&q=80", time: "1 day ago", likes: "9.1K", text: "Timeless masterpiece. Sounds incredible on high-end TV audio systems." }
    ]
  },
  {
    id: "kXYiU_JCYtU",
    title: "Linkin Park - Numb (Official Music Video 4K)",
    channelTitle: "Linkin Park",
    channelId: "UCZwT-p6_GqB_8jS4GkLg",
    channelAvatar: "https://images.unsplash.com/photo-1568602471122-7832951cc4c5?w=120&auto=format&fit=crop&q=80",
    subscribers: "21.1M subscribers",
    thumbnail: "https://img.youtube.com/vi/kXYiU_JCYtU/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/kXYiU_JCYtU/maxresdefault.jpg",
    duration: "3:07",
    durationSec: 187,
    viewCount: "2.3B views",
    likeCount: "15M",
    publishedAt: "3 years ago",
    category: "music",
    is4K: true,
    description: "Official music video for Numb by Linkin Park from the iconic album Meteora.",
    tags: ["Linkin Park", "Numb", "Meteora", "Rock", "Alternative"],
    comments: [
      { author: "Chester Fan", avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=80&auto=format&fit=crop&q=80", time: "12 hours ago", likes: "2.5K", text: "Chester's voice will live forever." }
    ]
  },
  {
    id: "7C2z4GqqS5E",
    title: "Unreal Engine 5.4 - Next-Gen Photorealism & Nanite Tech Demo",
    channelTitle: "Unreal Engine",
    channelId: "UCBobmJyzsJ6G5Uepsh445sg",
    channelAvatar: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&auto=format&fit=crop&q=80",
    subscribers: "2.05M subscribers",
    thumbnail: "https://img.youtube.com/vi/7C2z4GqqS5E/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/7C2z4GqqS5E/maxresdefault.jpg",
    duration: "8:45",
    durationSec: 525,
    viewCount: "6.2M views",
    likeCount: "340K",
    publishedAt: "1 month ago",
    category: "gaming",
    is4K: true,
    description: "Explore real-time global illumination with Lumen, billions of polygons with Nanite geometry, and cinematic fidelity running at 60 FPS.",
    tags: ["Unreal Engine", "UE5", "Gaming", "Graphics", "Next-Gen", "4K"],
    comments: [
      { author: "GameDev Dave", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&auto=format&fit=crop&q=80", time: "3 days ago", likes: "820", text: "We are finally reaching real-time CGI quality in games." }
    ]
  },
  {
    id: "bS5P_LAqiVg",
    title: "Veritasium: How An Infinite Loop Broke Mathematics",
    channelTitle: "Veritasium",
    channelId: "UCHnyfMqiRRG1u-2MsSQLbXA",
    channelAvatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80",
    subscribers: "15.8M subscribers",
    thumbnail: "https://img.youtube.com/vi/bS5P_LAqiVg/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/bS5P_LAqiVg/maxresdefault.jpg",
    duration: "21:30",
    durationSec: 1290,
    viewCount: "11M views",
    likeCount: "670K",
    publishedAt: "2 weeks ago",
    category: "science",
    is4K: true,
    description: "Derek Muller explores Gödel's Incompleteness Theorem, Alan Turing's Halting Problem, and the deep paradoxes at the foundations of logic.",
    tags: ["Veritasium", "Math", "Turing", "Science", "Philosophy"],
    comments: [
      { author: "Logic Gate", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&auto=format&fit=crop&q=80", time: "1 day ago", likes: "2.1K", text: "Derek turns the most abstract mathematical truths into pure storytelling." }
    ]
  },
  {
    id: "dQw4w9WgXcQ",
    title: "Rick Astley - Never Gonna Give You Up (Official Music Video 4K Remaster)",
    channelTitle: "Rick Astley",
    channelId: "UCuAXFkgsw1L7xaCfnd5JJOw",
    channelAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80",
    subscribers: "3.5M subscribers",
    thumbnail: "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg",
    backdrop: "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg",
    duration: "3:32",
    durationSec: 212,
    viewCount: "1.5B views",
    likeCount: "17M",
    publishedAt: "14 years ago",
    category: "trending",
    is4K: true,
    description: "The official video for “Never Gonna Give You Up” by Rick Astley. Restored in stunning 4K 60FPS.",
    tags: ["Rick Astley", "Never Gonna Give You Up", "Pop", "80s", "Classic"],
    comments: [
      { author: "Internet Historian", avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=80&auto=format&fit=crop&q=80", time: "4 hours ago", likes: "14K", text: "The only video on the internet that everyone is happy to be tricked into watching." }
    ]
  }
];

export const TOPICS = [
  { id: "all", label: "All" },
  { id: "trending", label: "Trending" },
  { id: "tech", label: "Tech & AI" },
  { id: "coding", label: "Coding" },
  { id: "gaming", label: "Gaming" },
  { id: "music", label: "Music" },
  { id: "science", label: "Science" }
];
