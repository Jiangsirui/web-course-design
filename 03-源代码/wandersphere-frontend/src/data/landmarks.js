import { EXTRA_LANDMARKS } from './extraLandmarks.js'

export const ART_STYLES = [
  { id: 'watercolor', label: '手绘水彩绘本', shortLabel: '水彩绘本', desc: '温柔淡彩手绘 · 纸纹旅行画册风' },
  { id: 'diorama', label: '立体微缩模型', shortLabel: '微缩模型', desc: '悬浮地层切面 · 建筑微缩手办感' },
  { id: 'film', label: '胶片写实风光', shortLabel: '胶片风光', desc: '清晨柔光胶片 · 空气感实景定格' }
]

const CORE_LANDMARKS = [
  {
    id: 'guilin',
    name: '桂林阳朔漓江',
    enName: 'Guilin Li River',
    country: '中国 · 广西',
    continent: '亚洲',
    lat: 25.2736,
    lng: 110.29,
    elevation: 156,
    packId: 'east-asia',
    rarity: 'SSR',
    biome: 'karst',
    audioType: 'river',
    bestMonths: '4月—5月 · 9月—10月',
    tags: ['喀斯特峰林', '竹筏烟雨', '青瓦吊脚楼'],
    tagline: '千峰倒影入清江，烟雨青瓦映漓水',
    defaultNote: '清晨江面腾起薄雾时，远处的喀斯特峰林像水墨慢慢晕开在宣纸上。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [8, 10, 14, 20, 24, 27, 29, 29, 26, 21, 15, 10],
      rain: [62, 95, 130, 210, 320, 340, 215, 168, 92, 86, 68, 48]
    },
    lore: {
      geology: '亿万年前古海洋沉积的厚层石灰岩经地壳抬升与亚热带充沛雨水长期溶蚀，雕琢出全球最典型的峰丛洼地与峰林平原地貌，漓江宛如一条翡翠丝带绕行于孤峰之间。',
      architecture: '沿江村镇顺应多雨湿热气候，保留了黑瓦白墙的桂北民居与临水木构吊脚楼；青石板老街、坡屋顶飞檐与江畔竹筏共同构成了极具东方山水诗意的空间尺度。',
      travelNote: '最推荐清晨六点半站在兴坪或遇龙河畔，此时江面风平浪静、薄雾尚未散尽，整片山谷会泛起温和的青蓝色微光。'
    },
    artworks: {
      diorama: '/artworks/guilin_diorama.webp',
      watercolor: '/artworks/guilin_watercolor.webp',
      film: '/artworks/guilin_film.webp'
    }
  },
  {
    id: 'kyoto',
    name: '京都祇园古巷',
    enName: 'Kyoto Higashiyama',
    country: '日本 · 京都',
    continent: '亚洲',
    lat: 35.0037,
    lng: 135.7785,
    elevation: 68,
    packId: 'east-asia',
    rarity: 'SR',
    biome: 'heritage',
    audioType: 'windbell',
    bestMonths: '3月—4月 · 11月',
    tags: ['木构町屋', '五重塔', '石板坡道'],
    tagline: '八坂塔影落石阶，木格纸灯候微风',
    defaultNote: '傍晚薄暮刚落，木窗透出暖黄色灯笼光，连石板路都在轻轻呼吸着古都的慢时光。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [4, 5, 9, 15, 20, 23, 27, 29, 24, 18, 12, 7],
      rain: [50, 68, 112, 118, 146, 210, 215, 142, 168, 128, 76, 52]
    },
    lore: {
      geology: '京都坐落于三面环山的冲积盆地之中，东山山麓缓坡由花岗岩风化砂砾堆积而成，丰富的地下山泉滋养了千年古寺苔庭与柔和润泽的微气候。',
      architecture: '高密度保存了江户至明治时期的“京町屋”木构联排建筑，细密木格窗（格子户）兼具通风采光与遮蔽隐私功能，与远处的五重木塔形成克制而优雅的天际线。',
      travelNote: '避开正午喧嚣，在清晨七点前沿二年坂、三年坂漫步，能听见檐角风铃轻响与清扫石阶的沙沙声。'
    },
    artworks: {
      diorama: '/artworks/kyoto_diorama.webp',
      watercolor: '/artworks/kyoto_watercolor.webp',
      film: '/artworks/kyoto_film.webp'
    }
  },
  {
    id: 'iceland',
    name: '冰岛维克黑沙滩',
    enName: 'Vik Reynisfjara',
    country: '冰岛 · 南部区',
    continent: '欧洲',
    lat: 63.4186,
    lng: -19.006,
    elevation: 18,
    packId: 'wild',
    rarity: 'SSR',
    biome: 'polar',
    audioType: 'ocean',
    bestMonths: '6月—8月 · 9月—10月',
    tags: ['玄武岩柱', '火山黑沙', '红顶教堂'],
    tagline: '玄武风琴柱耸立，大西洋白浪吻黑沙',
    defaultNote: '冷峻的火山黑沙与山坡上那座孤零零的红顶白教堂，构成了世界尽头最温柔的反差色。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [1, 1, 2, 4, 7, 10, 12, 11, 8, 5, 2, 1],
      rain: [195, 180, 175, 150, 130, 125, 140, 165, 210, 225, 200, 215]
    },
    lore: {
      geology: '北大西洋中脊火山喷发出的灼热玄武岩熔岩遇冰冷海水骤冷收缩，断裂成宛如管风琴般的规则六边形石柱群；历经北大西洋狂涛长期磨蚀，将熔岩碎成乌黑细腻的黑沙滩。',
      architecture: '小镇建筑延续极简北欧功能美学：外墙包覆耐风蚀浅色波纹铁板，配合高坡度红色斜屋顶以迅速排雪；山丘上的白色维克小教堂既是地标，也是风暴时的避险高点。',
      travelNote: '北大西洋涌浪虽美却力量惊人，站在干燥黑沙高处聆听海浪与海鹦鸣叫，是最安全也最震撼的打开方式。'
    },
    artworks: {
      diorama: '/artworks/iceland_diorama.webp',
      watercolor: '/artworks/iceland_watercolor.webp',
      film: '/artworks/iceland_film.webp'
    }
  },
  {
    id: 'santorini',
    name: '圣托里尼伊亚',
    enName: 'Santorini Oia',
    country: '希腊 · 基克拉泽斯',
    continent: '欧洲',
    lat: 36.4618,
    lng: 25.3753,
    elevation: 120,
    packId: 'europe',
    rarity: 'SR',
    biome: 'coast',
    audioType: 'ocean',
    bestMonths: '5月—6月 · 9月—10月',
    tags: ['火山崖壁', '蓝顶白屋', '爱琴海落日'],
    tagline: '月牙火山崖上的白屋蓝穹，盛满爱琴海的风',
    defaultNote: '海风把白墙吹得干净明亮，仿佛每扇蓝色小门推开后都能直接接住一整片爱琴海的微光。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [12, 12, 14, 17, 21, 25, 27, 27, 24, 20, 17, 14],
      rain: [68, 52, 42, 20, 12, 3, 1, 1, 8, 30, 58, 72]
    },
    lore: {
      geology: '公元前1600年一场剧烈的米诺斯火山爆发使岛屿中心塌陷沉入海底，形成了如今新月状的陡峭火山破口崖壁，岩层剖面呈现出赭红、黑灰与浮石白交织的地质年轮。',
      architecture: '基克拉泽斯民居顺着陡坡凿岩而建，形成冬暖夏凉的拱顶洞穴屋（Cave House）；外墙厚涂反射烈日的生石灰白浆，搭配标志性钴蓝圆顶教堂与迎海面风车。',
      travelNote: '清晨日出前后伊亚小巷几乎空无一人，阳光柔和倾斜在阶梯和三角梅上，比日落时分更令人心动。'
    },
    artworks: {
      diorama: '/artworks/santorini_diorama.webp',
      watercolor: '/artworks/santorini_watercolor.webp',
      film: '/artworks/santorini_film.webp'
    }
  },
  {
    id: 'lauterbrunnen',
    name: '瑞士劳特布龙嫩',
    enName: 'Lauterbrunnen Valley',
    country: '瑞士 · 伯尔尼高地',
    continent: '欧洲',
    lat: 46.5935,
    lng: 7.9091,
    elevation: 802,
    packId: 'europe',
    rarity: 'SR',
    biome: 'forest',
    audioType: 'wind',
    bestMonths: '6月—9月',
    tags: ['U型冰川谷', '悬崖飞瀑', '木质雪山屋'],
    tagline: '七十二道悬崖飞瀑垂落，绿茵尽头是雪山',
    defaultNote: '山风裹挟着瀑布细碎的水雾吹过木屋阳台，连牧场上牛铃的声音都像慢了半拍。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [-2, -1, 3, 7, 12, 15, 17, 17, 13, 9, 3, -1],
      rain: [68, 62, 74, 86, 118, 138, 145, 142, 102, 82, 78, 74]
    },
    lore: {
      geology: '第四纪冰川沿阿尔卑斯断裂带缓慢掘蚀出两壁近乎垂直的典型 U 型冰川槽谷；侧支冰川融水从高悬谷壁一跃而下，造就了谷中多达七十余道如施陶河瀑布般的悬谷飞瀑。',
      architecture: '瑞士伯尔尼木屋（Chalet）采用厚实落叶松原木搭建，宽大出挑的缓坡木顶可在冬季承托厚雪以作天然保温层，阳台上终年盛开天竺葵。',
      travelNote: '顺着谷底平坦小径徒步穿过草甸与奶牛牧场，每一转弯都能抬头望见雪峰与水雾彩虹。'
    },
    artworks: {
      diorama: '/artworks/lauterbrunnen_diorama.webp',
      watercolor: '/artworks/lauterbrunnen_watercolor.webp',
      film: '/artworks/lauterbrunnen_film.webp'
    }
  },
  {
    id: 'burano',
    name: '威尼斯布拉诺岛',
    enName: 'Venice Burano',
    country: '意大利 · 威尼托',
    continent: '欧洲',
    lat: 45.4854,
    lng: 12.4167,
    elevation: 2,
    packId: 'europe',
    rarity: 'R',
    biome: 'coast',
    audioType: 'ocean',
    bestMonths: '4月—6月 · 9月—10月',
    tags: ['马卡龙彩屋', '泻湖运河', '石拱小桥'],
    tagline: '泻湖晨雾散去后，整座小岛打翻了水粉调色盘',
    defaultNote: '每栋小屋都被涂成柔暖的奶油黄、薄荷绿和陶土粉，倒映在平静运河里摇曳生姿。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [4, 5, 9, 13, 18, 22, 24, 24, 20, 15, 9, 5],
      rain: [48, 46, 56, 68, 72, 76, 62, 66, 70, 76, 78, 54]
    },
    lore: {
      geology: '位于亚得里亚海北端浅水泻湖中的泥沙冲积岛群，沙洲屏障削弱了外海巨浪，塑造出宁静如镜的内陆水上水道体系。',
      architecture: '相传昔日出海捕鱼的居民为在浓雾中迅速辨认自家门户，在紧密相连的砖木联排二层小屋立面刷涂饱和而柔和的色彩；市政至今仍规范居民只能从指定柔彩色卡中选择涂装色。',
      travelNote: '坐在石拱桥边晒太阳看彩船缓缓划过，能感受到威尼斯本岛难得的松弛生活气息。'
    },
    artworks: {
      diorama: '/artworks/burano_diorama.webp',
      watercolor: '/artworks/burano_watercolor.webp',
      film: '/artworks/burano_film.webp'
    }
  },
  {
    id: 'morocco',
    name: '摩洛哥舍夫沙万',
    enName: 'Chefchaouen Morocco',
    country: '摩洛哥 · 里夫山脉',
    continent: '非洲',
    lat: 35.1688,
    lng: -5.2636,
    elevation: 580,
    packId: 'wild',
    rarity: 'R',
    biome: 'desert',
    audioType: 'wind',
    bestMonths: '3月—5月 · 9月—11月',
    tags: ['天蓝阶梯巷', '马蹄拱门', '沙海山麓'],
    tagline: '里夫山坡上的蓝色迷宫，连台阶都浸着温柔天光',
    defaultNote: '转角处一盆红陶花盆静静倚在天蓝色墙根下，阳光晒暖了整座安静的北非山城。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [10, 11, 13, 15, 19, 23, 27, 27, 24, 19, 14, 11],
      rain: [115, 102, 84, 66, 38, 12, 2, 4, 20, 62, 108, 125]
    },
    lore: {
      geology: '嵌套在北非里夫山脉双峰之间的石灰岩山谷斜坡上，南侧与壮阔的阿特拉斯山麓和沙海相望，拥有丰沛山泉与地中海向荒漠过渡的独特气候。',
      architecture: '老城麦地那顺应陡峭山坡层层叠筑，窄巷曲折以遮挡夏日烈日；安达卢西亚与摩尔风格融合的马蹄形拱门和阶梯墙壁年年涂刷深浅不一的天蓝、粉蓝与松石蓝矿物质涂料。',
      travelNote: '不要跟着导航走，顺着阶梯向上攀至西班牙清真寺山顶平台，看整座蓝城与金色山影沐浴在暮色里。'
    },
    artworks: {
      diorama: '/artworks/morocco_diorama.webp',
      watercolor: '/artworks/morocco_watercolor.webp',
      film: '/artworks/morocco_film.webp'
    }
  },
  {
    id: 'machupicchu',
    name: '秘鲁马丘比丘',
    enName: 'Machu Picchu',
    country: '秘鲁 · 库斯科',
    continent: '南美洲',
    lat: -13.1631,
    lng: -72.545,
    elevation: 2430,
    packId: 'global',
    rarity: 'SSR',
    biome: 'forest',
    audioType: 'wind',
    bestMonths: '5月—9月',
    tags: ['安第斯云雾', '印加巨石', '高山梯田'],
    tagline: '安第斯山脊云雾散开的一瞬，天空之城静立千年',
    defaultNote: '山风掠过层层叠叠的青绿石筑梯田，不用一滴泥浆咬合的巨石仍在回应着云海。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [14, 14, 14, 14, 13, 12, 12, 13, 14, 15, 15, 14],
      rain: [245, 250, 230, 145, 58, 35, 38, 52, 92, 165, 195, 235]
    },
    lore: {
      geology: '雄踞于安第斯山脉东坡花岗岩山脊之上，三面环绕深切千米的乌鲁班巴河大峡谷，热带暖湿气流爬升至此凝结为终年缭绕的高山云雾林生态。',
      architecture: '15世纪印加帝国工程师采用精密的干砌琢石（Ashlar）工艺，使每块多边形巨石严丝合缝且自带抗震弹性，配合数百级排水石梯田，完美顺应山地水文与天文历法。',
      travelNote: '清晨从太阳门方向望去，往往先见云海翻涌，几分钟后第一缕晨光照亮华纳比丘尖峰。'
    },
    artworks: {
      diorama: '/artworks/machupicchu_diorama.webp',
      watercolor: '/artworks/machupicchu_watercolor.webp',
      film: '/artworks/machupicchu_film.webp'
    }
  },
  {
    id: 'reef',
    name: '澳大利亚心形大堡礁',
    enName: 'Heart Reef Whitsunday',
    country: '澳大利亚 · 昆士兰',
    continent: '大洋洲',
    lat: -19.7783,
    lng: 149.2455,
    elevation: 4,
    packId: 'wild',
    rarity: 'R',
    biome: 'ocean',
    audioType: 'ocean',
    bestMonths: '6月—10月',
    tags: ['翡翠珊瑚礁', '白沙拖尾', '浅海泻湖'],
    tagline: '太平洋暖流与珊瑚虫共同编织的一枚翡翠心印',
    defaultNote: '深蓝海沟与翡翠浅滩之间隔着一道柔软白沙线，海水清透得能看清海底的光影。',
    climate: {
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      temp: [28, 28, 27, 25, 23, 21, 20, 21, 23, 25, 27, 28],
      rain: [235, 255, 195, 115, 72, 48, 36, 28, 26, 42, 78, 155]
    },
    lore: {
      geology: '亿万珊瑚虫在热带暖流与浅海大陆架上历经数千年沉积钙化生长，潮汐与海浪自然雕琢出这片心形珊瑚环礁，外围环绕着纯净石英白沙洲与渐变翡翠泻湖。',
      architecture: '保护区周边多采用架空生态木栈道、轻盈白顶观景灯塔与低干预水上木屋，最大限度避开海底珊瑚群落，建筑线条融入宽阔的海天边界。',
      travelNote: '旱季七八月海水能见度最高，柔和南风吹拂下，整片环礁宛如一颗嵌在蓝色绒布上的宝石。'
    },
    artworks: {
      diorama: '/artworks/reef_diorama.webp',
      watercolor: '/artworks/reef_watercolor.webp',
      film: '/artworks/reef_film.webp'
    }
  }
].map((lm) => ({
  ...lm,
  packId: 'global',
  hasMultiStyle: true
}))

const TIER_ORDER = { SSR: 0, SR: 1, R: 2 }

// Complete 100-Card Global Atlas (5 SSR · 15 SR · 80 R), ordered by tier with collector serials #001-#100
export const LANDMARKS = [...CORE_LANDMARKS, ...EXTRA_LANDMARKS]
  .sort((a, b) => (TIER_ORDER[a.rarity] ?? 9) - (TIER_ORDER[b.rarity] ?? 9))
  .map((lm, idx, arr) => ({
    ...lm,
    cardNo: idx + 1,
    totalCards: arr.length
  }))

export const CARD_PACKS = [
  {
    id: 'global',
    name: '全球风物典藏包',
    enName: 'WANDERSPHERE · 100 CARDS',
    subtitle: '百大秘境全收录 · 5 SSR · 15 SR · 80 R',
    badge: '百卡典藏',
    coverArt: '/artworks/packs/pack_global.webp',
    foilBase: 'linear-gradient(155deg, #5c46b8 0%, #3a5ad9 50%, #d46ba8 100%)',
    swatchGradient: 'linear-gradient(135deg, #7c5cff 0%, #f59ec4 52%, #ffd875 100%)',
    accentColor: '#ffe091',
    rimTint: 'rgba(255, 224, 145, 0.55)',
    sealColor: '#d9a441',
    poolIds: LANDMARKS.map((l) => l.id)
  }
]

export const BIOME_FALLBACKS = {
  ocean: {
    label: '深海大洋 · 洋流海域',
    biomeTitle: '蔚蓝大洋与深海洋流生态',
    artwork: '/artworks/biomes/ocean.webp',
    audioType: 'ocean',
    tags: ['大洋环流', '深海海盆', '海洋微气候'],
    geology: '这片海域远离大陆架喧嚣，表层暖流与深层冷流在此缓慢交换热量与养分，调节着整颗星球的呼吸节律与季风降水。',
    architecture: '茫茫海面上虽无常住城镇，却承载着远洋科考船与古老航海星图的航迹；洋面波纹在晨昏阳光下呈现出如丝绸般流动的层次。',
    travelNote: '点击大洋深处同样是一场温柔的探索——试试向附近岛屿滑去，或者在右上角点击「随心飞跃」前往下一处未知秘境。'
  },
  polar: {
    label: '极地冰原 · 苔原奇观',
    biomeTitle: '冰川冻土与极光天幕',
    artwork: '/artworks/biomes/polar.webp',
    audioType: 'wind',
    tags: ['冰盖苔原', '极昼极夜', '极光穹顶'],
    geology: '高纬度地区漫长的冬季使积雪层层压实成致密冰川，冰川反射了绝大多数太阳辐射，也保存着地球数十万年来最纯净的古气候气泡记忆。',
    architecture: '极地边缘居民点与科考站通常采用防风抬升架空结构、三层保温木质或彩色铝镁板小屋，以鲜明暖色在银白雪原中标识出温暖港湾。',
    travelNote: '在无边冰雪的静谧里，哪怕一盏窗边微光都像灯塔一样给人带来安宁。'
  },
  desert: {
    label: '广袤沙海 · 绿洲戈壁',
    biomeTitle: '风成沙丘与绿洲生境',
    artwork: '/artworks/biomes/desert.webp',
    audioType: 'wind',
    tags: ['新月沙丘', '地下暗泉', '夯土拱屋'],
    geology: '信风日复一日搬运细沙，堆叠出线条宛如雕塑般优美的新月形沙丘与风蚀雅丹；山麓雪水渗入地下砂砾层，在低洼处涌现出一片片生机勃勃的绿洲。',
    architecture: '干旱区传统建筑多就地取用泥砖、夯土与椰枣木梁，厚重墙体配合内庭院水池与高侧风塔（Badgir），在热浪中营造出阴凉静谧的微气候。',
    travelNote: '沙海最美的时刻在日落前半小时，沙脊一侧亮如暖金，另一侧渐渐沉入温柔的紫罗兰阴影。'
  },
  forest: {
    label: '高山林谷 · 苍翠山原',
    biomeTitle: '山地森林与溪谷地貌',
    artwork: '/artworks/biomes/forest.webp',
    audioType: 'wind',
    tags: ['山地河谷', '云杉林海', '石桥木屋'],
    geology: '板块挤压隆起的褶皱山系与丰沛地形雨共同孕育出层峦叠翠的山地森林，林下厚实腐殖土像天然海绵般蓄养出清冽长流的山间溪涧。',
    architecture: '山谷聚落常顺等高线错落排布，以原木榫卯屋架与石砌地基抵御山风湿气，烟囱升起的炊烟让整座森林多了一份人间烟火气。',
    travelNote: '深呼吸一口虚拟的山间松林空气，听着风穿过树梢的沙沙声，让思绪慢下来。'
  },
  coast: {
    label: '海岛岸线 · 温暖港湾',
    biomeTitle: '海蚀峭壁与海湾聚落',
    artwork: '/artworks/biomes/coast.webp',
    audioType: 'ocean',
    tags: ['海蚀崖壁', '白塔海湾', '渔港微风'],
    geology: '海浪日夜冲刷着海岸基岩，切出曲折的海湾、海蚀洞与月牙形细沙海滩，海陆热力差异造就了昼夜交替吹拂的凉爽海陆风。',
    architecture: '沿海村镇常围绕避风港湾扇形展开，标志性的纯白航海灯塔、防波堤石阶和朝海露台构成了最经典的滨海人文轮廓。',
    travelNote: '海岸线永远是陆地向大海递出的一封温柔情书。'
  }
}

export function classifyOceanOrRegion(lat, lng) {
  if (Math.abs(lat) >= 64) {
    return {
      name: lat > 0 ? '北冰洋极地冰域' : '南极洲冰原海域',
      country: lat > 0 ? '北极圈 · 高纬冰域' : '南极圈 · 极地冰原',
      continent: lat > 0 ? '北极域' : '南极洲',
      biome: 'polar'
    }
  }
  // Rough ocean basin names for fallback when Nominatim has no administrative match
  let oceanName = '深海大洋秘境'
  let subLabel = '国际公海 · 自然洋流区'
  if (lng >= -70 && lng <= 20 && lat > -60 && lat < 65) {
    oceanName = lat >= 0 ? '北大西洋暖流海域' : '南大西洋深海海域'
  } else if (lng >= 20 && lng <= 120 && lat <= 30 && lat > -60) {
    oceanName = '印度洋季风海域'
  } else {
    oceanName = lat >= 0 ? '北太平洋环流海域' : '南太平洋珊瑚海盆'
  }
  return {
    name: oceanName,
    country: subLabel,
    continent: '全球海域',
    biome: 'ocean'
  }
}
