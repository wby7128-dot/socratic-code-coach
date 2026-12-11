/**
 * 内置高频编程作业苏格拉底引导题库 (纯前端零外部 AI 依赖)
 * 严格遵循防剧透原则：
 * 1. 所有快捷按钮只提供「求助/换例/填空」动作，绝不在按钮里泄露核心代码或答案；
 * 2. 每一步均提供明确的判据关键词与反例追问，绝不靠字数蒙混过关。
 */

const SAFE_FOLLOWUPS_STEP1 = [
  "💡 给我一点提示",
  "🧪 换一个更小的例子带我推",
  "🧱 给我填空思路提示",
];

const SAFE_FOLLOWUPS_STEP2 = [
  "🧱 给我带空白的填空框架",
  "💡 给我一点提示",
  "🔍 帮我定位卡在哪一步",
];

const SAFE_FOLLOWUPS_STEP3 = [
  "💡 给一点边界排查提示",
  "🧪 拿一个极端输入考考我",
  "🧱 给我检查清单",
];

export const TOPICS = [
  {
    id: "palindrome",
    title: "回文字符串 / 回文数判断",
    patterns: [/回文/i, /palindrome/i, /正读.*反读/, /对称.*字符串/],
    steps: [
      {
        widget: "palindrome",
        stageLabel: "第 1 步 · 建立直觉（先别急着敲代码）",
        prompt: `很好！我们不直接背代码，先用人脑想清楚规则。\n\n给你两个单词：**\`"level"\`** 和 **\`"hello"\`**。你一眼就能看出 \`"level"\` 是回文，\`"hello"\` 不是——如果让你教一个完全不懂回文的小朋友怎么**逐个字母对比**，你会让他把**第 1 个字母**和哪个位置的字母比？`,
        keywords: ["最后", "倒数", "末尾", "尾", "对称", "反向", "反转", "反过来", "右边", "-1"],
        rejectPatterns: [
          /(不要|不用|别|没必要|不需要).{0,10}(比较|对比|看首尾|看最后|反转|反过来)/,
          /只看中间/,
        ],
        hint: "把 `\"level\"` 写在纸上：最左边是 `l`，最右边也是 `l`；往中间各走一步，左边是 `e`，右边也是 `e`……",
        scaffold: "提示方向：可以对比「首尾对称位置」，也可以把整个字符串「____」过来看看一不一样！",
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 把直觉翻译成代码思路",
        prompt: `太棒了！无论是「**首尾双指针向中间比**」，还是「**把字符串反转后对比是否相等**」，核心直觉你已经完全抓住了！\n\n现在请你**自己写出来**：如果用 Python 判断 \`s\` 是不是回文，切片 \`s[?]\` 里步长怎么写，或者双指针发现 \`s[left] != s[right]\` 时应该返回什么？`,
        keywords: ["::-1", "reversed", "false", "left", "right", "+1", "-1", "==", "双指针", "切片", "反转"],
        rejectPatterns: [
          /(反转|双指针|切片).{0,8}(没必要|没有必要|不用|不需要)/,
          /(随便|直接).{0,6}返回\s*true/i,
        ],
        hint: "Python 切片格式是 `s[起点:终点:步长]`，步长写负一代表从右往左倒着取；如果用双指针，一旦首尾不等就立刻返回假值。",
        scaffold: `试着把下面任一方案的空白处自己写出来：\n\`\`\`python\n# 方案 A（Python 切片一行核心）：\ndef is_palindrome(s):\n    return s == s[____]\n\n# 方案 B（通用双指针核心）：\nleft, right = 0, len(s) - 1\nwhile left < right:\n    if s[left] != s[right]:\n        return ____\n    left += 1\n    right -= 1\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 边界自检（最后一道考官题）",
        prompt: `核心逻辑已经通了！答辩前最后考你一个**边界细节**：\n\n如果用户输入的是带大小写或空格的句子，比如 \`"Race car"\`，直接做对称比较会返回 \`True\` 还是 \`False\`？我们预处理时应该先对字符串做哪两个小操作？`,
        keywords: ["false", "错", "小写", "lower", "空格", "replace", "strip", "统一", "去掉"],
        rejectPatterns: [
          /(不需要|不用|不必|无需).{0,10}(去.*空格|空格|小写|lower|处理|清洗)/,
          /(直接|全部).{0,6}(认为|当成|返回).{0,4}(对|true)/i,
        ],
        hint: "`'R'` 和 `'r'` 在计算机里编码不同，空格也会打乱对称性。想想统一大小写和去掉空格的方法！",
        scaffold: `在判断前先清洗数据，空白处应调用什么方法？\n\`\`\`python\nclean = s.replace(" ", "").____()\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜独立通关！** 你已经自己走完了「回文判断」的完整推导：\n1. **清洗输入**（转小写、去空格）；\n2. **核心判定**：切片反转比对或左右双指针逐步向中间收缩，遇不等立刻返回 \`False\`。\n\n现在试着关掉页面，在编辑器里亲手默写并跑通几个边界测试用例吧！`,
      },
    ],
  },
  {
    id: "fibonacci",
    title: "斐波那契数列与递归理解",
    patterns: [/斐波那契/i, /fibonacci/i, /fib\s*\(/i, /兔子数列/, /递归.*不懂|不懂.*递归/],
    steps: [
      {
        widget: "fibonacci",
        stageLabel: "第 1 步 · 看懂规律与「刹车条件」",
        prompt: `很多同学看递归晕，是因为试图把 10 层调用全塞进脑子！我们按答辩老师的考法，只看最简单的前几项：\n\n斐波那契数列是：\`1, 1, 2, 3, 5, 8, ...\`（从第 3 项起，每一项等于前两项之和）。\n\n先回答第 1 题：在写递归函数 \`fib(n)\` 时，如果**不写 \`if n <= 2: return 1\`** 这一行，调用 \`fib(5)\` 会发生什么后果？`,
        keywords: ["死循环", "无限", "栈溢出", "停不下来", "不会停", "报错", "recursion", "负数", "崩溃"],
        hint: "`fib(5)` 会找 `fib(4)` 和 `fib(3)`，一路往下找 `fib(1)`、`fib(0)`、`fib(-1)`……如果没有 `if` 拦住它，它能停下来吗？",
        scaffold: "思考方向：缺少「递归终止条件（Base Case）」，函数会一直往下调用直到触发____！",
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 画出最小递归树",
        prompt: `回答非常到位！没有终止条件就会无限递归导致栈溢出（\`RecursionError\`）。\n\n第 2 题：假设有了 \`if n <= 2: return 1\`，并且 \`return fib(n - 1) + fib(n - 2)\`。请你手动算一下，调用 **\`fib(4)\`** 时，\`fib(2)\` 一共会被计算几次？`,
        keywords: ["2", "两", "两次", "重复"],
        hint: "把 `fib(4)` 拆成 `fib(3) + fib(2)`；再把左边的 `fib(3)` 拆成 `fib(2) + fib(1)`——数一数出现了几个 `fib(2)`？",
        scaffold: `看这棵展开树：\n\`\`\`text\n        fib(4)\n       /      \\\n    fib(3)   fib(2)\n    /    \\\nfib(2)  fib(1)\n\`\`\`\n数一下 \`fib(2)\` 出现了几次？`,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 为什么老师爱问「算 fib(50) 会卡死」？",
        prompt: `漂亮！算 \`fib(4)\` 时 \`fib(2)\` 就重算了 2 次；算 \`fib(50)\` 时重复计算会指数级爆炸，电脑直接卡死！\n\n最后一关：既然卡死的原因是「**算过的子问题反复重算**」，你觉得用什么思路可以优化成秒出结果？`,
        keywords: ["循环", "for", "迭代", "缓存", "记忆", "字典", "动态规划", "dp", "lru_cache", "存起来", "变量"],
        hint: "两个方向都满分：① 用字典/缓存把算过的结果存下来（记忆化）；② 不用递归，用循环从小往大递推！",
        scaffold: `循环递推的核心就两行，空白处怎么更新？\n\`\`\`python\na, b = 1, 1\nfor _ in range(n - 2):\n    a, b = ____, ____\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **答辩通关绿灯！** 你已经自己掌握了递归最核心的三个答辩得分点：\n1. **必须有 Base Case（终止条件）** 防止栈溢出；\n2. **纯递归存在大量重叠子问题**，复杂度高达 $O(2^n)$；\n3. **优化手段**：用记忆化缓存或循环迭代降到 $O(n)$。`,
      },
    ],
  },
  {
    id: "bubble_sort",
    title: "冒泡排序（Bubble Sort）",
    patterns: [/冒泡排序/, /冒泡/, /bubble\s*sort/i],
    steps: [
      {
        widget: "bubble_sort",
        stageLabel: "第 1 步 · 理解「一轮冒泡」做了什么",
        prompt: `假设数组是 **\`[5, 2, 8, 1]\`**，我们要按**从小到大**排。\n\n第 1 轮从左到右，每次只比较**相邻的两个数**（前大后小就交换）。请你手推一下：第 1 轮走完后，**哪一个数字**一定会像气泡一样「浮」到最右边？`,
        keywords: ["8", "最大", "最大的数"],
        hint: "一步步看：`5` 和 `2` 换 → `[2, 5, 8, 1]`；`5` 和 `8` 不换；`8` 和 `1` 换 → `[2, 5, 1, 8]`。最右边现在是谁？",
        scaffold: "相邻两两比较，大的往右挤，所以第 1 轮结束后，整个数组里____的数肯定就位在最末尾！",
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 下一趟还要比较末尾已经归位的数吗？",
        prompt: `答得漂亮！每一趟冒泡都能把当前剩下的**最大数**送到末尾归位。\n\n第 2 题：假设数组长度为 \`n\`，外层循环已经完成了 \`i\` 趟（\`i\` 从 \`0\` 开始计数，或按第 \`k\` 趟 \`k\` 从 \`1\` 开始计数）。那么下一趟两两比较相邻元素 \`arr[j]\` 与 \`arr[j + 1]\` 时，**还需要再比较末尾已经归位的那些大数吗**？内层循环的比较范围应该怎么缩小？`,
        keywords: ["越界", "j+1", "排好", "不用比", "不需要", "不用", "跳过", "已经", "少比", "最后", "范围", "n-i", "n - i", "n-1-i", "n - 1 - i", "归位"],
        rejectPatterns: [
          /(还|仍然|必须|一定).{0,4}(要|需要).{0,4}(比较|比).{0,6}(末尾|最后|8|归位)/,
          /(每趟|每次).{0,4}都.{0,4}比到最后/,
        ],
        hint: "拆开看两点：① 末尾已经归位的数不需要重复比较（0 起始写 `n - 1 - i`，1 起始写 `n - i` 都可以）；② 访问 `arr[j + 1]` 时还要避免下标越界。",
        scaffold: `看懂这两层循环的边界（假设 i 从 0 开始）：\n\`\`\`python\nfor i in range(n - 1):\n    for j in range(____):\n        if arr[j] > arr[j + 1]:\n            arr[j], arr[j + 1] = ____, ____\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 提前结束优化",
        prompt: `完全说到点子上了！最后一步通关题：如果传进来的数组本来就是有序的（比如 \`[1, 2, 3, 4]\`），第 1 轮走下来**一次交换都没发生**。我们可以加一个布尔标志 \`swapped = False\`，检测到无交换时应该做什么？`,
        keywords: ["break", "提前", "结束", "退出", "停止", "已经有序", "不用继续"],
        hint: "如果一整轮从头到尾都没发生任何交换，说明所有相邻元素都已经有序了，后面的轮次还需要继续跑吗？",
        scaffold: `在每轮内层循环结束后加一句判断：\n\`\`\`python\nif not swapped:\n    ____  # 说明已经完全有序，直接结束！\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜通关冒泡排序！** 你已经独立推导出完整精髓：外层 \`n - 1\` 轮、内层 \`n - 1 - i\` 防越界且跳过已排好区、配合 \`swapped\` 标志提前 \`break\` 优化。`,
      },
    ],
  },
  {
    id: "binary_search",
    title: "二分查找（Binary Search）",
    patterns: [/二分查找/, /二分法/, /折半查找/, /binary\s*search/i],
    steps: [
      {
        widget: "binary_search",
        stageLabel: "第 1 步 · 猜数字游戏与前提条件",
        prompt: `先玩个小游戏：我在心里想了一个 \`1～100\` 之间的整数，每次你猜一个数，我只告诉你「大了」或「小了」。你第一次猜 50，我说「大了」，查找范围立刻砍掉一半。\n\n请问：二分查找能每次直接扔掉一半元素，它对输入的数组有一个**绝对硬性的前提条件**是什么？`,
        keywords: ["有序", "排序", "从小到大", "单调", "排好序"],
        hint: "如果数组是乱序的 `[9, 2, 7, 1, 5]`，你看了中间的 `7` 比目标小，你能放心把左半边全扔掉吗？",
        scaffold: "只有当数组满足「____」时，看一眼中间值才能确定目标在哪一半。",
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 左右指针怎么更新才不会死循环？",
        prompt: `没错，**数组有序**是二分查找的生命线！\n\n设左边界 \`left = 0\`，右边界 \`right = len(nums) - 1\`，中间下标 \`mid = (left + right) // 2\`。\n\n如果发现 **\`nums[mid] < target\`**，说明目标在 \`mid\` 的哪一侧？应该把 \`left\` 更新成 \`mid\` 还是 \`mid + 1\`？为什么？`,
        keywords: ["右", "mid + 1", "mid+1", "排除", "已经查过", "死循环"],
        hint: "既然 `nums[mid]` 已经确定比 `target` 小了（肯定不是答案），下一轮还需要把 `mid` 本身留在新范围里吗？",
        scaffold: `填出更新边界的核心两行：\n\`\`\`python\nwhile left <= right:\n    mid = (left + right) // 2\n    if nums[mid] == target:\n        return mid\n    elif nums[mid] < target:\n        left = ____\n    else:\n        right = ____\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 为什么 while 条件是 `left <= right`？",
        prompt: `太准了！最后一步确认：循环条件为什么写 **\`while left <= right:\`**（带等号），而不是 \`left < right\`？如果数组里只剩 **1 个元素**（此时 \`left == right\`），不带等号会发生什么？`,
        keywords: ["漏", "跳过", "检查不到", "最后一个", "找不到", "1个", "边界"],
        hint: "假设数组只有 `[5]`，目标也是 `5`：一开始 `left = 0, right = 0`，如果条件是 `left < right`，循环体一次都不会进！",
        scaffold: "带等号 `left <= right` 才能保证区间缩到只剩____个元素时依然会检查它。",
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜通关二分查找！** 你已经自己攻克了二分最容易写错的 3 个关键点：有序前提、\`mid ± 1\` 排除防死循环、闭区间 \`left <= right\` 防漏查单元素。`,
      },
    ],
  },
  {
    id: "prime_number",
    title: "素数（质数）判断",
    patterns: [/素数/, /质数/, /prime/i],
    steps: [
      {
        stageLabel: "🔍 第 1 步 · 先把最小边界堵住",
        prompt: `按数学定义，素数是「大于 1 且只能被 1 和自身整除的整数」。那如果输入的是 **\`n = 1\`、\`0\` 或负数**，函数应该直接返回什么？`,
        keywords: ["false", "不是", "否", "非素数"],
        hint: "注意定义里的第一句话：**大于 1** 的整数。所以 `1`、`0`、`-5` 都算素数吗？",
        scaffold: `函数开头先加一句边界拦截：\n\`\`\`python\nif n <= 1:\n    return ____\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 怎么验证 `n` 有没有其他因数？",
        prompt: `边界守住了！接下来用循环去试除 \`i\`：在代码里「\`n\` 能被 \`i\` 整除」用哪个运算符判断？一旦找到**哪怕一个**能整除的 \`i\`，需要把循环全部跑完吗？`,
        keywords: ["%", "取模", "取余", "== 0", "不用", "直接", "false", "break", "立刻"],
        hint: "取余运算符是 `%`，整除意味着余数为 `0`。只要抓到一个因数，就已经确定不是素数了！",
        scaffold: `补全循环体中的判断：\n\`\`\`python\nfor i in range(2, int(n ** 0.5) + 1):\n    if n ____ i == 0:\n        return ____\nreturn True\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 为什么循环只需要试到 √n？",
        prompt: `最后一个答辩加分问题：拿 \`36\` 举个例子（\`36 = 4 × 9 = 6 × 6\`），你能用一句话说说**为什么试除到 $\\sqrt{n}$ 就够了，不需要试到 \`n - 1\` 吗**？`,
        keywords: ["成对", "对称", "两个", "大于", "小于", "根号", "因数", "因子", "另一半"],
        hint: "如果 `n = a × b`，`a` 和 `b` 可能同时都大于 `√n` 吗？如果同时大于 `√n`，乘积会怎样？",
        scaffold: "因为因数总是成对出现的：如果存在一个大于 √n 的因数，必然配对一个____的因数，早就被提前抓到了！",
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜通关素数判断！** 拦截 \`n <= 1\` + 遍历到 \`int(n ** 0.5) + 1\` + \`n % i == 0\` 提前返回 \`False\`，复杂度从 $O(n)$ 优化到 $O(\\sqrt{n})$！`,
      },
    ],
  },
  {
    id: "narcissistic",
    title: "水仙花数 / 拆解各位数字",
    patterns: [/水仙花/, /阿姆斯特朗/, /拆.*个位|个十百位/, /narcissistic/i],
    steps: [
      {
        stageLabel: "🔍 第 1 步 · 拆出个位和百位",
        prompt: `水仙花数是 3 位数（\`100 ~ 999\`），各位数字的立方和等于它本身（如 \`153 = 1³ + 5³ + 3³\`）。\n\n拿到 \`num = 153\`，不用转字符串，怎么用**整除 \`//\` 和取余 \`%\`** 分别把**个位 \`3\`** 和 **百位 \`1\`** 拆出来？`,
        keywords: ["% 10", "%10", "// 100", "//100", "取余", "整除"],
        hint: "`153` 除以 `10` 的余数是多少？`153` 除以 `100` 的整数商又是多少？",
        scaffold: `试着填出个位和百位：\n\`\`\`python\na = num ____ 100  # 百位 -> 1\nc = num ____ 10   # 个位 -> 3\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 抠出夹在中间的「十位」",
        prompt: `拆得太准了！那夹在中间的**十位 \`5\`**（以 \`153\` 为例）怎么拆？想想先砍掉尾巴变成 \`15\`，再取它的个位，怎么组合写成一行式子？`,
        keywords: ["// 10", "//10", "% 10", "%10", "% 100", "%100"],
        hint: "两步走：`153 // 10` 得到 `15`，再对 `15` 取余 `10` 就拿到 `5` 了！",
        scaffold: `把十位公式补全：\n\`\`\`python\nb = (num ____ 10) ____ 10  # 十位 -> 5\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 拼出完整判断条件",
        prompt: `百位 \`a\`、十位 \`b\`、个位 \`c\` 都拆出来了！最后一步：在 \`for num in range(100, 1000):\` 里，用什么 \`if\` 条件判定它是水仙花数？`,
        keywords: ["** 3", "**3", "a*a*a", "== num", "立方"],
        hint: "在 Python 中，幂运算（次方）是双星号 `**`，比如 `a ** 3` 表示 `a` 的立方。",
        scaffold: `填完最后这句判断就通关：\n\`\`\`python\nif a**3 + b**3 + c**3 == ____:\n    print(num)\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜独立通关水仙花数！** 你已经完全掌握整数拆位套路（\`// 100\`、\`(// 10) % 10\`、\`% 10\`），跑一遍就能找出全部 4 个水仙花数：**153, 370, 371, 407**！`,
      },
    ],
  },
  {
    id: "dedup_list",
    title: "列表去重（保持原顺序）",
    patterns: [/去重/, /重复元素/, /dedup/i],
    steps: [
      {
        stageLabel: "🔍 第 1 步 · `set()` 的便利与坑",
        prompt: `给你一个列表 \`nums = [3, 1, 2, 1, 3, 5]\`。如果题目要求**「去重的同时必须保留元素原来的先后顺序」**，直接写 \`list(set(nums))\` 靠谱吗？为什么？`,
        keywords: ["无序", "顺序", "乱", "不靠谱", "不能", "打乱", "不保证"],
        hint: "集合（`set`）底层是哈希表，它记录元素时关心插入顺序吗？",
        scaffold: "因为集合是____的，直接强转可能会打乱原来的顺序！",
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 自己动手保序去重",
        prompt: `意识很敏锐！准备一个空列表 \`result = []\`，遍历 \`nums\` 里的每个元素 \`x\`。在把 \`x\` 放进 \`result\` 之前，你应该先检查什么条件？`,
        keywords: ["not in", "不在", "没有", "是否存在", "判断", "seen"],
        hint: "想象你在门口检票：只有当这个元素「还没有出现在 `result` 里」时，才允许追加进去！",
        scaffold: `把判断条件填进空白处：\n\`\`\`python\nresult = []\nfor x in nums:\n    if x ____ result:\n        result.append(x)\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 大数据量下的速度进阶",
        prompt: `逻辑完全正确！最后加分题：如果 \`nums\` 有 10 万个元素，每次在列表里 \`x not in result\` 会变慢（$O(n^2)$）。怎么借助集合或字典，既**保序**又达到 **$O(n)$ 飞快速度**？`,
        keywords: ["seen", "set", "集合", "dict", "fromkeys", "o(1)", "查找快", "哈希"],
        hint: "用 `seen = set()` 专门负责秒查 `if x not in seen:`，或者利用 Python 3.7+ 字典保序的特性！",
        scaffold: `补全高效保序写法：\n\`\`\`python\nseen, result = set(), []\nfor x in nums:\n    if x not in seen:\n        seen.____(x)\n        result.append(x)\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜通关列表去重！** 不仅会基础版保序去重，还掌握了 **\`seen = set()\` 辅助 $O(n)$ 保序去重** 与 **\`dict.fromkeys\`**！`,
      },
    ],
  },
  {
    id: "two_sum",
    title: "两数之和（经典算法入门）",
    patterns: [/两数之和/, /two\s*sum/i, /和为\s*target/i],
    steps: [
      {
        stageLabel: "🔍 第 1 步 · 先用最朴素的思路破题",
        prompt: `给你 \`nums = [2, 7, 11, 15]\` 和目标值 \`target = 9\`，找和等于 \`target\` 的两个下标。\n\n如果用两层循环穷举两两组合，第二层循环起点 \`j\` 应该从 \`0\` 开始还是从 **\`i + 1\`** 开始？为什么？`,
        keywords: ["两层", "2层", "i+1", "i + 1", "不能", "同一个", "重复", "自己"],
        hint: "同一个元素能和自己相加两次吗？而且 `(2, 7)` 查过之后，还需要再查一遍 `(7, 2)` 吗？",
        scaffold: "内层从 `i + 1` 开始，既避免____，又避免重复配对！",
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 从 $O(n^2)$ 进化到 $O(n)$",
        prompt: `当你遍历到数字 \`x = 7\`，目标是 \`target = 9\` 时，你心里其实只想知道「之前有没有见过它配对的另一半」。\n\n用什么表达式算出这个「另一半」？又用什么数据结构能 $O(1)$ 瞬间查到它之前出现过没有？`,
        keywords: ["target - x", "target-x", "9-7", "差", "字典", "dict", "哈希", "map"],
        hint: "要找的另一半就是目标值减去当前值！哪种数据结构通过 key 查找只需 $O(1)$，还能顺便存下标？",
        scaffold: `把「记笔记」的思路填进代码：\n\`\`\`python\nseen = {}  # 存 {数值: 下标}\nfor i, x in enumerate(nums):\n    need = ____\n    if need in seen:\n        return [seen[need], i]\n    seen[x] = i\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 顺序陷阱检查",
        prompt: `最后考你一个容易踩坑的顺序问题：上面代码里，**为什么必须先检查 \`if need in seen:\`，然后再执行 \`seen[x] = i\`**，而不能反过来先存再查？*(提示：想想 \`nums = [3, 2, 4], target = 6\`！)*`,
        keywords: ["自己", "同一个", "3+3", "重复", "匹配到自己", "相同下标"],
        hint: "当 `target = 6`、当前数字 `x = 3` 时，`need = 3`。如果先把 `3` 存进 `seen` 再查，它会匹配到谁？",
        scaffold: "如果先存再查，当 `target = 6, x = 3` 时会把**当前元素____**误当成另一半！",
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜独立通关「两数之和」！** 你完成了从 $O(n^2)$ 暴力到 $O(n)$ 字典查补数的跃迁，还避开了「先查后存防自匹配」的经典陷阱！`,
      },
    ],
  },
  {
    id: "multiplication_table",
    title: "九九乘法表（双层嵌套循环）",
    patterns: [/九九乘法/, /乘法表/, /双层循环/, /嵌套循环/],
    steps: [
      {
        stageLabel: "🔍 第 1 步 · 观察行和列的规律",
        prompt: `打印九九乘法表时：第 1 行有 1 个算式，第 2 行有 2 个算式……那么第 \`i\` 行有几个算式？内层循环 \`j\` 应该从 \`1\` 跑到哪里停？`,
        keywords: ["i", "i+1", "i个", "当前行", "相等"],
        hint: "第 3 行有 3 个算式（`j = 1, 2, 3`），内层 `j` 的终点正好由外层行号决定！",
        scaffold: `注意 Python 的 \`range(start, stop)\` 左闭右开，要包含 \`i\` 应该写：\n\`\`\`python\nfor i in range(1, 10):\n    for j in range(1, ____):\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 怎么控制「同行不换行，行末再换行」？",
        prompt: `Python 的 \`print()\` 默认打印完就自动换行。你知道在 \`print(..., end=...)\` 里传什么，才能让同一行的算式横着对齐？又在哪里放一个空的 \`print()\` 来换行？`,
        keywords: ["end", "\\t", "空格", "外层", "内层结束", "print()", "制表符"],
        hint: "内层用制表符或空格隔开不换行；等内层跑完一整行，在外层缩进放一个空 `print()` 换行！",
        scaffold: `把换行和缩进补全：\n\`\`\`python\nfor i in range(1, 10):\n    for j in range(1, i + 1):\n        print(f"{j}×{i}={i*j}", end="____")\n    ____  # 这一行打完啦，换到下一行\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 举一反三小挑战",
        prompt: `最后一题检验真懂了没：如果老师让你改成打印 **倒三角九九乘法表**（第 1 行 9 个，最后 1 行 1 个），你只需要改**哪一行**的 \`range\`？怎么改？`,
        keywords: ["外层", "9, 0, -1", "倒序", "i", "第一行", "步长", "-1"],
        hint: "内层依然是 `1` 到 `i`，只要让外层的 `i` 从 `9` 倒数到 `1` 就行了！",
        scaffold: "把外层 `range(1, 10)` 改成 `range(____, ____, -1)` 即可！",
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜通关九九乘法表！** 你已经吃透双层嵌套循环的核心：**外层管行、内层依赖外层变量 \`i\`、\`end\` 管同行拼接、外层末尾 \`print()\` 管换行**！`,
      },
    ],
  },
  {
    id: "factorial_sum",
    title: "阶乘与累加求和",
    patterns: [/阶乘/, /factorial/i, /累加/, /求和/],
    steps: [
      {
        stageLabel: "🔍 第 1 步 · 累加与累乘的「初始值」区别",
        prompt: `写累加时结果变量初始化为 \`0\`；那写**阶乘累乘**时，结果变量 \`result\` 能不能也初始化为 \`0\`？应该初始化为多少？为什么？`,
        keywords: ["1", "不能", "0乘", "一直是0", "全变0"],
        hint: "任何数乘以 `0` 都等于什么？如果 `result = 0`，乘一万次结果还是多少？",
        scaffold: "加法单位元是 `0`，乘法单位元是 `____`，所以阶乘必须初始化为它！",
        followups: SAFE_FOLLOWUPS_STEP1,
      },
      {
        stageLabel: "💡 第 2 步 · 写出循环体与负数边界",
        prompt: `答得非常快！那循环体里面怎么更新 \`result\`？如果是负数（如 \`n = -3\`）又该怎么处理？`,
        keywords: ["*=", "result * i", "负数", "报错", "无效", "if n < 0", "判断"],
        hint: "循环里用累乘更新；而负数没有阶乘，开头加一个判断拦住即可。",
        scaffold: `补全核心两处：\n\`\`\`python\ndef factorial(n):\n    if n < 0:\n        return "负数没有阶乘"\n    result = 1\n    for i in range(1, n + 1):\n        result ____ i\n    return result\n\`\`\``,
        followups: SAFE_FOLLOWUPS_STEP2,
      },
      {
        stageLabel: "🧪 第 3 步 · 思考递归版本",
        prompt: `最后一道巩固题：如果把阶乘改写成**递归公式** \`n! = n × (n - 1)!\`，那么终止条件（\`n == 0\` 或 \`n == 1\`）应该返回什么？`,
        keywords: ["1", "return 1"],
        hint: "`0! = 1` 且 `1! = 1`，递归到最小规模时直接返回这个值就能一路乘回来！",
        scaffold: "当 `n <= 1` 时 `return ____`，否则 `return n * factorial(n - 1)`。",
        followups: SAFE_FOLLOWUPS_STEP3,
        passSummary: `🟢 **恭喜通关阶乘与累加！** 你已经牢牢记住「累加初值 0，累乘初值 1，负数先拦截」，循环版和递归版都能独立写出！`,
      },
    ],
  },
];

export function matchTopic(text) {
  for (const topic of TOPICS) {
    if (topic.patterns.some((re) => re.test(text))) {
      return topic;
    }
  }
  return null;
}
