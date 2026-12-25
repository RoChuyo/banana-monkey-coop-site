/* ==========================================================================
   香蕉猴作社 (Banana Monkey Co-op) — Unified Store, Contest State & Exhibit Catalog
   Compatible with localStorage keys: bmc_member, bd_likes, bmc_votes, bmc_user_works
   ========================================================================== */

window.BMCStore = (function () {
  const KEYS = {
    MEMBER: 'bmc_member',
    LIKES: 'bd_likes',
    VOTES: 'bmc_votes',
    USER_WORKS: 'bmc_user_works',
    GAME_CAUGHT: 'bmc_game_caught',
    LOGIN_FAILS: 'bmc_login_fails',
    AWARD_IDEAS: 'bmc_award_ideas',
    VOL2_PROPOSALS: 'bmc_vol2_proposals',
    CONTEST_STATE: 'bmc_contest_state',
    COIN_LEDGER: 'bmc_coin_ledger',
  };

  const VALID_POSES = ['cheer', 'dance', 'wave', 'proud', 'think', 'banana'];

  // Data-driven Contest & Exhibition Schedule (unconfirmed dates marked transparently!)
  const DEFAULT_CONTEST = {
    vol: 1,
    issueLabel: '第一届「O design」',
    themeTitle: 'O design',
    themePrompt: '用你的作品，回答你理解的「O」。不限专业、媒介或题材，不必画香蕉。',
    status: 'open', // 'upcoming' | 'open' | 'judging' | 'announced'
    exhibitRange: '2026.12 — 长期在线展出',
    submitDeadline: '2027.02.28 23:59 (UTC+8 · 暂定)',
    judgingWindow: '待公布（截稿后开启评审与观众投蕉币）',
    announceDate: '待公布',
    nextIssueLabel: '第 2 期（筹备中）',
    nextIssueNote: '下一期主题与展厅筹备中，敬请期待。',
  };

  // Curated Vol 1「O design」High-Definition Example Exhibits (Explicitly tagged isSample: true!)
  const VOL1_WORKS = [
    {
      id: 'v1-01', num: '#01', vol: 1, isSample: true, title: '折叠纸板单椅', author: '野蕉 01',
      material: '家具 / 瓦楞原纸折痕结构', awardEntry: false,
      photo: 'assets/photos/01_chair.jpg', likes: 12, coins: 4, tag: '仅展出',
      story: '只用一张完整瓦楞纸板通过三道对折构成承重三角结构，不打胶、不用钉，折完即坐。',
    },
    {
      id: 'v1-02', num: '#02', vol: 1, isSample: true, title: '没做完的圆环野生台灯', author: '野蕉 07',
      material: '产品 / 废旧铝合金 · 黄铜开关', awardEntry: true,
      themeNote: '把没打磨完的圆环焊口留成「O」的呼吸口。',
      photo: 'assets/photos/02_lamp.jpg', photos: ['assets/photos/02_lamp.jpg', 'assets/photos/08_dark3d.jpg'],
      likes: 18, coins: 6, tag: '已参赛',
      story: '用废旧铝合金圆环与手工黄铜开关焊成的台灯原型，故意保留未打磨的焊点与外露导线。',
    },
    {
      id: 'v1-03', num: '#03', vol: 1, isSample: true, title: '粗陶异形舟状容器', author: '泥猴阿土',
      material: '手作陶瓷 / 柴烧粗陶 · 灰釉', awardEntry: true,
      themeNote: '一只敞开的器皿轮廓，就是日常里的「O」。',
      photo: 'assets/photos/03_ceramic.jpg', likes: 24, coins: 9, tag: '已参赛',
      story: '手工捏制的粗陶舟形碗，保留坯体粗糙的烧结质感，用来盛放钥匙、果核或小物。',
    },
    {
      id: 'v1-04', num: '#04', vol: 1, isSample: true, title: '街头网格试验海报', author: '字猴 K',
      material: '平面设计 / 丝网印刷 · 再生棉纸', awardEntry: false,
      photo: 'assets/photos/04_poster.jpg', likes: 9, coins: 3, tag: '仅展出',
      story: '把字母拆解进手工贴网格的实验海报，四角以黑色胶带直接上墙，让纸张和墙面一起呼吸。',
    },
    {
      id: 'v1-05', num: '#05', vol: 1, isSample: true, title: '磁带机械计时器', author: '磁带猴 88',
      material: '机械手作 / 透明旧卡带 · 定制机芯', awardEntry: true,
      themeNote: '左右双卷轴构成两个咬合旋转的「O」。',
      photo: 'assets/photos/05_cassette.jpg', likes: 15, coins: 5, tag: '已参赛',
      story: '把上世纪的透明卡带改造成桌面指针时钟，提醒人们时间并不只有匀速一条线。',
    },
    {
      id: 'v1-06', num: '#06', vol: 1, isSample: true, title: '野焊几何果篮', author: '铁丝猴',
      material: '金属手作 / 4mm 钢筋 · 手工点焊', awardEntry: false,
      photo: 'assets/photos/06_basket.jpg', likes: 11, coins: 2, tag: '仅展出',
      story: '无模具徒手点焊的几何多面体果篮，每一条焊缝都微微偏斜，自带手工温度。',
    },
    {
      id: 'v1-07', num: '#07', vol: 1, isSample: true, title: '微缩粘土小剧场', author: '芭娜娜',
      material: '雕塑插画 / 哑光超轻雕塑粘土', awardEntry: true,
      themeNote: '把二维符号捏成立体圆环里的微型故事。',
      photo: 'assets/photos/07_clay.jpg', likes: 27, coins: 8, tag: '已参赛',
      story: '探索二维几何符号转译成三维触感微缩雕塑的幽默张力，保留指尖捏合的原始纹理。',
    },
    {
      id: 'v1-08', num: '#08', vol: 1, isSample: true, title: '黑金光环双体雕塑', author: '光环研究所',
      material: '装置雕塑 / 琥珀树脂 · 哑光黑陶 · LED', awardEntry: true,
      themeNote: '暖光「O」环里，亮面与哑光彼此照亮。',
      photo: 'assets/photos/08_dark3d.jpg', likes: 31, coins: 11, tag: '已参赛',
      story: '半透明琥珀材质与吸光黑曜石质感在「O」形暖光环内交叠，呈现出乎意料的材质对话。',
    },
    {
      id: 'v1-09', num: '#09', vol: 1, isSample: true, title: '静物摄影研究 No.9', author: '白纸猴',
      material: '胶片摄影 / 120 中画幅微距', awardEntry: false,
      photo: 'assets/photos/09_minimal.jpg', likes: 16, coins: 5, tag: '仅展出',
      story: '在无影宣纸背景上观察极日常的曲线形态，只要认真打光端详，日常物品就是完整雕塑。',
    },
    {
      id: 'v1-10', num: '#10', vol: 1, isSample: true, title: '60% 过程态石板摄影', author: '时间猴',
      material: '实验摄影 / 天然板岩 · 局部显色', awardEntry: true,
      themeNote: '从 0 到 1 之间，60% 未定型的瞬间最迷人。',
      photo: 'assets/photos/10_ripening.jpg', likes: 19, coins: 6, tag: '已参赛',
      story: '定格色彩从冷灰过渡到亮黄的中间态瞬间——很多好想法就诞生在尚未定型的过程里。',
    },
    {
      id: 'v1-11', num: '#11', vol: 1, isSample: true, title: '熏烧哑光黑陶习作', author: '炭烧实验室',
      material: '陶瓷 / 熏烧黑陶 · 蜂蜡抛光', awardEntry: true,
      themeNote: '用一黑到底的反差色重写大家对圆润弧线的印象。',
      photo: 'assets/photos/11_black_banana.jpg', likes: 22, coins: 7, tag: '已参赛',
      story: '全黑哑光陶瓷习作：不追逐光滑瓷釉，靠炭熏纹理与手工抛光站上展台中央。',
    },
    {
      id: 'v1-12', num: '#12', vol: 1, isSample: true, title: '高空钢梁午休摄影', author: '胶片大圣',
      material: '概念摄影 / 银盐黑白胶片 · 手工点色', awardEntry: true,
      themeNote: '用黑白胶片与一点亮黄，把高空构图变成轻松的玩笑。',
      photo: 'assets/photos/12_skyscraper.jpg', likes: 34, coins: 12, tag: '已参赛',
      story: '致敬 1932 年经典摩天楼午餐照的戏仿摄影：高空钢梁上的午休瞬间，把严肃建筑史拍出幽默感。',
    },
  ];

  // Vol 0「创社试验期」Archive Works (Explicitly marked sample/archive!)
  const VOL0_WORKS = [
    {
      id: 'v0-gold', num: 'VOL.00 金', vol: 0, isSample: true, title: '《创社自封大金蕉》', author: '香蕉猴作社创社团',
      material: '120 微距静物 · 第 0 期金香蕉得主', awardEntry: true, winner: 'gold',
      photo: 'assets/photos/13_gold_banana.jpg', likes: 88, coins: 24, tag: '金香蕉',
      story: '第 0 期创社试验阶段留下的第一件综合设计归档标本，记录平台从零起步的原点。',
    },
    {
      id: 'v0-black', num: 'VOL.00 黑', vol: 0, isSample: true, title: '《熟过头的叛逆黑蕉》', author: '匿名野猴 00',
      material: '哑光炭黑标本 · 第 0 期黑香蕉得主', awardEntry: true, winner: 'black',
      photo: 'assets/photos/11_black_banana.jpg', likes: 64, coins: 17, tag: '黑香蕉',
      story: '不按套路出牌的实验标本，确立了「黑香蕉 · 意外之作奖」的评选精神。',
    },
    {
      id: 'v0-03', num: 'VOL.00 #03', vol: 0, isSample: true, title: '《三枚创始蕉币》', author: '铸币猴',
      material: '黄铜蚀刻 · 观众投票机制原型', awardEntry: false,
      photo: 'assets/photos/14_coins.jpg', likes: 41, coins: 10, tag: '创社档案',
      story: '每一位新入社员都会获得 3 枚蕉币，不买卖，只在品种馆投给你最喜欢的作品。',
    },
  ];

  function safeParse(str, fallback) {
    try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
  }

  function sanitizePose(pose) {
    return VALID_POSES.includes(pose) ? pose : 'cheer';
  }

  function getContestConfig() {
    const saved = safeParse(localStorage.getItem(KEYS.CONTEST_STATE), null);
    return { ...DEFAULT_CONTEST, ...(saved || {}) };
  }

  function setContestStatus(status) {
    const valid = ['upcoming', 'open', 'judging', 'announced'];
    if (!valid.includes(status)) return getContestConfig();
    const next = { ...getContestConfig(), status };
    localStorage.setItem(KEYS.CONTEST_STATE, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('bmc:contest-changed', { detail: next }));
    return next;
  }

  function getLikesMap() {
    return safeParse(localStorage.getItem(KEYS.LIKES), {});
  }

  function isLiked(workId) {
    return !!getLikesMap()[workId];
  }

  function toggleLike(workId) {
    const map = getLikesMap();
    if (map[workId]) {
      delete map[workId];
    } else {
      map[workId] = Date.now();
    }
    localStorage.setItem(KEYS.LIKES, JSON.stringify(map));
    return !!map[workId];
  }

  function getVotesMap() {
    return safeParse(localStorage.getItem(KEYS.VOTES), {});
  }

  function hasVoted(workId) {
    return !!getVotesMap()[workId];
  }

  function getCoinLedger() {
    return safeParse(localStorage.getItem(KEYS.COIN_LEDGER), []);
  }

  function appendCoinTx({ type, delta, label }) {
    const list = getCoinLedger();
    const now = new Date();
    const time = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    list.unshift({ id: `tx-${Date.now()}-${Math.floor(Math.random() * 999)}`, type, delta, label, time });
    localStorage.setItem(KEYS.COIN_LEDGER, JSON.stringify(list.slice(0, 50)));
  }

  function getMember() {
    const m = safeParse(localStorage.getItem(KEYS.MEMBER), null);
    if (!m) return null;
    m.pose = sanitizePose(m.pose);
    if (typeof m.coins !== 'number') m.coins = 3;
    return m;
  }

  function saveMember(member) {
    member.pose = sanitizePose(member.pose);
    localStorage.setItem(KEYS.MEMBER, JSON.stringify(member));
    window.dispatchEvent(new CustomEvent('bmc:member-changed', { detail: member }));
    return member;
  }

  function logout() {
    localStorage.removeItem(KEYS.MEMBER);
    window.dispatchEvent(new CustomEvent('bmc:member-changed', { detail: null }));
  }

  function generateBackupKey() {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let out = '';
    for (let i = 0; i < 12; i++) {
      if (i > 0 && i % 4 === 0) out += '-';
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function joinMember({ name, password, contact = '', pose = 'cheer' }) {
    const num = String(42 + Math.floor(Math.random() * 450)).padStart(4, '0');
    const now = new Date();
    const joinedAt = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}`;
    const member = {
      id: `NO.${num}`,
      name: name.trim() || '芭娜娜',
      password,
      contact: (contact || '').trim(),
      pose: sanitizePose(pose),
      coins: 3,
      joinedAt,
      backupKey: generateBackupKey(),
      keySaved: false,
    };
    saveMember(member);
    appendCoinTx({ type: 'grant', delta: +3, label: '领取社员证初始赠送' });
    return member;
  }

  function updateMemberContact(contact) {
    const m = getMember();
    if (!m) return null;
    m.contact = (contact || '').trim();
    return saveMember(m);
  }

  function quickDemoJoin() {
    const existing = getMember();
    if (existing) return existing;
    return joinMember({ name: '芭娜娜', password: 'demo', contact: 'banana@coop.org', pose: 'cheer' });
  }

  function castVote(workId) {
    const member = getMember();
    if (!member) return { ok: false, reason: 'NO_MEMBER' };
    const votes = getVotesMap();
    if (votes[workId]) return { ok: false, reason: 'ALREADY_VOTED' };
    const work = getAllWorks().find((w) => w.id === workId);
    if (!work) return { ok: false, reason: 'NOT_FOUND' };
    if (work.author === member.name) return { ok: false, reason: 'SELF_VOTE' };
    if (member.coins <= 0) return { ok: false, reason: 'NO_COINS' };

    votes[workId] = { at: Date.now(), title: work.title, num: work.num };
    localStorage.setItem(KEYS.VOTES, JSON.stringify(votes));
    member.coins = Math.max(0, member.coins - 1);
    saveMember(member);
    appendCoinTx({ type: 'vote', delta: -1, label: `投票给作品「${work.title}」` });
    return { ok: true, coinsLeft: member.coins };
  }

  const REVIEW_SEED = [
    {
      id: 'rev-seed-01', num: '#13', receiptNo: 'RC-2026-013', certNo: 'OB-2026-013', vol: 1, isSample: true,
      title: '磁吸胡桃木钥匙挂座（示例待审）', author: '木工猴小陈',
      email: 'woodmonkey@coop.org', material: '木作 / 黑胡桃木 · 钕磁铁 · 黄铜', awardEntry: true,
      themeNote: '把进门随手放钥匙的动作收进一个温暖的木头圆环。',
      photo: 'assets/photos/07_clay.jpg', photos: ['assets/photos/07_clay.jpg'], likes: 0, coins: 0, tag: '待审核',
      story: '三片微弯木片构成的门厅磁吸钥匙挂座，进门时钥匙靠磁力稳稳吸在中心。',
      emailVerified: true, authChecked: true, reviewStatus: 'pending_review',
      reviewFeedback: '', verifyCode: '842916', submittedDate: '2026.12.18', createdAt: Date.now() - 3600 * 1000 * 5,
    },
    {
      id: 'rev-seed-02', num: '#14', receiptNo: 'RC-2026-014', certNo: 'OB-2026-014', vol: 1, isSample: true,
      title: '再生纸浆手工书立（示例退回修改）', author: '芭娜娜',
      email: 'banana@coop.org', material: '纸艺 / 手抄废纸浆 · 植物染料', awardEntry: false,
      themeNote: '',
      photo: 'assets/photos/01_chair.jpg', photos: ['assets/photos/01_chair.jpg'], likes: 0, coins: 0, tag: '待补件',
      story: '用工作室攒了半年的废草图打成纸浆压模成的双面书立，正在调整底座配重。',
      emailVerified: true, authChecked: true, reviewStatus: 'revision',
      reviewFeedback: '想法很棒！请补拍一张正面自然光清晰图，并在创作说明里补充大致尺寸（厘米）后凭回执重新提交。',
      verifyCode: '619304', submittedDate: '2026.12.17', createdAt: Date.now() - 3600 * 1000 * 18,
    },
  ];

  function getReviewSeedState() {
    const saved = safeParse(localStorage.getItem('bmc_review_seeds'), null);
    if (saved && Array.isArray(saved) && saved.length > 0) return saved;
    localStorage.setItem('bmc_review_seeds', JSON.stringify(REVIEW_SEED));
    return REVIEW_SEED;
  }

  function saveReviewSeedState(arr) {
    localStorage.setItem('bmc_review_seeds', JSON.stringify(arr));
  }

  function getUserWorks() {
    return safeParse(localStorage.getItem(KEYS.USER_WORKS), []);
  }

  function saveUserWorks(list) {
    localStorage.setItem(KEYS.USER_WORKS, JSON.stringify(list));
  }

  function addUserWork({ title, story, material, author, email, awardEntry, themeNote = '', photo, photos, disclaimerAccepted = true }) {
    const list = getUserWorks();
    const numIdx = VOL1_WORKS.length + list.length + 3;
    const code = String(100000 + Math.floor(Math.random() * 899999));
    const photoList = Array.isArray(photos) && photos.length > 0 ? photos.filter(Boolean) : [photo];
    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const seq = String(numIdx).padStart(3, '0');
    const item = {
      id: `user-${Date.now()}`,
      num: `#${String(numIdx).padStart(2, '0')}`,
      receiptNo: `RC-${now.getFullYear()}-${seq}`,
      certNo: `OB-${now.getFullYear()}-${seq}`,
      vol: 1,
      isSample: false,
      title: title.trim(),
      author: author.trim(),
      email: email.trim(),
      material: (material || '自由媒介').trim(),
      awardEntry: !!awardEntry,
      themeNote: (themeNote || '').trim(),
      photo: photoList[0],
      photos: photoList,
      likes: 0,
      coins: 0,
      tag: awardEntry ? '已参赛' : '仅展出',
      story: story.trim(),
      disclaimerAccepted: !!disclaimerAccepted,
      emailVerified: false,
      authChecked: true,
      reviewStatus: 'pending_email', // 'pending_email' | 'pending_review' | 'approved' | 'revision' | 'withdrawn'
      reviewFeedback: '',
      verifyCode: code,
      submittedDate: dateStr,
      createdAt: Date.now(),
    };
    list.unshift(item);
    saveUserWorks(list);
    return item;
  }

  function getReviewItems() {
    return [...getUserWorks(), ...getReviewSeedState()];
  }

  function findWorkByReceipt(receiptCode) {
    const q = String(receiptCode || '').trim().toUpperCase();
    if (!q) return null;
    return getReviewItems().find((w) => (w.receiptNo || '').toUpperCase() === q || (w.certNo || '').toUpperCase() === q || w.id === receiptCode) || null;
  }

  function verifyWorkEmail(workId) {
    let found = null;
    const apply = (arr) => {
      for (const w of arr) {
        if (w.id === workId) {
          w.emailVerified = true;
          if (!w.reviewStatus || w.reviewStatus === 'pending_email') w.reviewStatus = 'pending_review';
          found = w;
        }
      }
    };
    const uList = getUserWorks(); apply(uList);
    if (found) { saveUserWorks(uList); return found; }
    const sList = getReviewSeedState(); apply(sList);
    if (found) saveReviewSeedState(sList);
    return found;
  }

  function updateUserWork(workId, patch) {
    let found = null;
    const applyPatch = (arr) => {
      for (const w of arr) {
        if (w.id === workId) {
          if (patch.title !== undefined) w.title = patch.title.trim();
          if (patch.story !== undefined) w.story = patch.story.trim();
          if (patch.material !== undefined) w.material = patch.material.trim();
          if (patch.themeNote !== undefined) w.themeNote = patch.themeNote.trim();
          if (patch.photo !== undefined) w.photo = patch.photo;
          w.reviewStatus = w.emailVerified ? 'pending_review' : 'pending_email';
          w.reviewFeedback = '';
          w.updatedAt = Date.now();
          found = w;
        }
      }
    };
    const uList = getUserWorks(); applyPatch(uList);
    if (found) { saveUserWorks(uList); return found; }
    const sList = getReviewSeedState(); applyPatch(sList);
    if (found) saveReviewSeedState(sList);
    return found;
  }

  function withdrawUserWork(workId) {
    let found = null;
    const apply = (arr) => {
      for (const w of arr) {
        if (w.id === workId) {
          w.reviewStatus = 'withdrawn';
          w.tag = '已撤稿';
          w.updatedAt = Date.now();
          found = w;
        }
      }
    };
    const uList = getUserWorks(); apply(uList);
    if (found) { saveUserWorks(uList); return found; }
    const sList = getReviewSeedState(); apply(sList);
    if (found) saveReviewSeedState(sList);
    return found;
  }

  function reviewWork(workId, { status, feedback = '', authChecked = true }) {
    let found = null;
    const applyReview = (arr) => {
      for (const w of arr) {
        if (w.id === workId) {
          w.reviewStatus = status; // 'approved' | 'revision' | 'withdrawn'
          w.reviewFeedback = feedback.trim();
          w.authChecked = !!authChecked;
          w.reviewedAt = Date.now();
          if (status === 'approved') {
            w.tag = w.awardEntry ? '已参赛' : '仅展出';
          } else if (status === 'revision') {
            w.tag = '待补件';
          } else if (status === 'withdrawn') {
            w.tag = '已撤稿';
          }
          found = w;
        }
      }
    };
    const uList = getUserWorks(); applyReview(uList);
    if (found) {
      saveUserWorks(uList);
    } else {
      const sList = getReviewSeedState(); applyReview(sList);
      if (found) saveReviewSeedState(sList);
    }
    if (found && status === 'approved' && !found.coinRewarded) {
      const m = getMember();
      if (m && m.name === found.author && m.coins < 5) {
        m.coins = Math.min(5, m.coins + 1);
        saveMember(m);
        appendCoinTx({ type: 'reward', delta: +1, label: `作品「${found.title}」审核上展奖励` });
        found.coinRewarded = true;
      }
    }
    return found;
  }

  // HONEST EXHIBITION RULE: Only approved works (+ clearly labeled sample works) appear in Hall!
  // Pending / revision / withdrawn works NEVER pretend to be exhibited!
  function getAllWorks(vol = null) {
    const approvedUsers = getUserWorks().filter((w) => w.reviewStatus === 'approved');
    const approvedSeeds = getReviewSeedState().filter((w) => w.reviewStatus === 'approved');
    const combined = [...approvedUsers, ...approvedSeeds, ...VOL1_WORKS, ...VOL0_WORKS];
    const likes = getLikesMap();
    const votes = getVotesMap();
    const enriched = combined.map((w) => ({
      ...w,
      displayLikes: (w.likes || 0) + (likes[w.id] ? 1 : 0),
      displayCoins: (w.coins || 0) + (votes[w.id] ? 1 : 0),
      liked: !!likes[w.id],
      voted: !!votes[w.id],
    }));
    return vol === null ? enriched : enriched.filter((w) => w.vol === vol);
  }

  function getWorkById(workId) {
    const all = getAllWorks();
    const hit = all.find((w) => w.id === workId);
    if (hit) return hit;
    const rev = getReviewItems().find((w) => w.id === workId);
    if (!rev) return null;
    const likes = getLikesMap();
    const votes = getVotesMap();
    return {
      ...rev,
      displayLikes: (rev.likes || 0) + (likes[rev.id] ? 1 : 0),
      displayCoins: (rev.coins || 0) + (votes[rev.id] ? 1 : 0),
      liked: !!likes[rev.id],
      voted: !!votes[rev.id],
    };
  }

  function getStats() {
    const likes = Object.keys(getLikesMap()).length;
    const votes = Object.keys(getVotesMap()).length;
    const userWorks = getUserWorks().filter((w) => w.reviewStatus !== 'withdrawn').length;
    return { likes, votes, userWorks };
  }

  function getCaughtBananas() {
    return safeParse(localStorage.getItem(KEYS.GAME_CAUGHT), ['classic', 'red']);
  }
  function catchBanana(key) {
    const arr = getCaughtBananas();
    if (!arr.includes(key)) {
      arr.push(key);
      localStorage.setItem(KEYS.GAME_CAUGHT, JSON.stringify(arr));
      return { isNew: true, list: arr };
    }
    return { isNew: false, list: arr };
  }

  const SEED_AWARD_IDEAS = [
    { id: 'idea-green', name: '青香蕉奖', desc: '颁给最生猛、还没完全做完但能量爆棚的原型', author: '野蕉 07', votes: 19, upvoted: false },
    { id: 'idea-spot',  name: '斑点香蕉奖', desc: '颁给第一眼很怪、越看越耐看的耐品之作', author: '字猴 K', votes: 14, upvoted: false },
    { id: 'idea-twin',  name: '双胞胎香蕉奖', desc: '颁给跨专业合作撞出的奇妙联名作品', author: '芭娜娜', votes: 11, upvoted: false },
  ];

  function getAwardIdeas() {
    const saved = safeParse(localStorage.getItem(KEYS.AWARD_IDEAS), null);
    if (saved && Array.isArray(saved) && saved.length > 0) return saved;
    localStorage.setItem(KEYS.AWARD_IDEAS, JSON.stringify(SEED_AWARD_IDEAS));
    return SEED_AWARD_IDEAS;
  }

  function addAwardIdea({ name, desc, author }) {
    const list = getAwardIdeas();
    const item = {
      id: `idea-${Date.now()}`,
      name: name.trim(),
      desc: desc.trim(),
      author: (author || '匿名社员').trim(),
      votes: 1,
      upvoted: true,
    };
    list.unshift(item);
    localStorage.setItem(KEYS.AWARD_IDEAS, JSON.stringify(list));
    return item;
  }

  function toggleAwardIdeaVote(id) {
    const list = getAwardIdeas();
    let hit = null;
    for (const item of list) {
      if (item.id === id) {
        item.upvoted = !item.upvoted;
        item.votes = Math.max(0, (item.votes || 0) + (item.upvoted ? 1 : -1));
        hit = item;
      }
    }
    localStorage.setItem(KEYS.AWARD_IDEAS, JSON.stringify(list));
    return hit;
  }

  return {
    KEYS, VALID_POSES,
    getContestConfig, setContestStatus,
    getMember, saveMember, logout, joinMember, updateMemberContact, quickDemoJoin,
    getCoinLedger, appendCoinTx,
    isLiked, toggleLike, getLikesMap,
    hasVoted, castVote, getVotesMap,
    getUserWorks, addUserWork, updateUserWork, withdrawUserWork,
    getReviewItems, findWorkByReceipt, verifyWorkEmail, reviewWork,
    getAllWorks, getWorkById, getStats,
    getCaughtBananas, catchBanana,
    getAwardIdeas, addAwardIdea, toggleAwardIdeaVote,
  };
})();
