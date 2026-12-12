/**
 * 启思小答 · 实战题目训练 & 错题本模块（零外部依赖）
 * 覆盖：题目卡片筛选、换一题、自动继承对话编程语言、分层提示、运行/提交判题反馈、错题本与进度本地持久化。
 */

const PRACTICE_STORAGE_KEY = "socratic-coach-practice-v1";
export const SUPPORTED_LANGUAGES = ["Python", "Java", "C++", "C", "JavaScript", "Go"];

export const PRACTICE_PROBLEMS = [
  {
    id: "p_bubble",
    topic: "冒泡排序",
    topicKey: "bubble_sort",
    title: "提前终止的冒泡排序",
    difficulty: "简单",
    duration: "6 分钟",
    passRate: "84%",
    languages: ["Python", "Java", "C++", "C", "JavaScript", "Go"],
    desc: "给定整数数组 nums，使用冒泡排序将其按升序排列。要求：内层循环正确缩小上界（不重复比较已归位元素），并在某一趟未发生交换时提前结束循环。",
    examples: [
      { input: "nums = [5, 2, 8, 1]", output: "[1, 2, 5, 8]" },
      { input: "nums = [1, 2, 3, 4]", output: "[1, 2, 3, 4]（第 1 趟无交换即提前终止）" },
    ],
    constraints: "0 ≤ nums.length ≤ 1000，-10^5 ≤ nums[i] ≤ 10^5",
    hints: [
      "提示 1（方向）：先想清楚每一趟完整扫描结束后，数组末尾会发生什么确定性的变化？",
      "提示 2（关键思路）：末尾已归位的元素不需要再参与比较，同时可以用一个布尔标记记录本趟是否发生过交换。",
      "提示 3（具体边界）：内层循环上界随趟数递减（n - 1 - i）；若整趟无交换则直接 break 提前结束。",
    ],
    templates: {
      Python: `def bubble_sort(nums):\n    n = len(nums)\n    # TODO: 补充外层循环、内层缩小边界与提前终止标记\n    return nums`,
      JavaScript: `function solve(nums) {\n  const n = nums.length;\n  // TODO: 补充冒泡排序逻辑并原地/返回排序后数组\n  return nums;\n}`,
      Java: `public static int[] bubbleSort(int[] nums) {\n    int n = nums.length;\n    // TODO: 补充双层循环、交换与 swapped 提前终止\n    return nums;\n}`,
      "C++": `vector<int> bubbleSort(vector<int>& nums) {\n    int n = nums.size();\n    // TODO: 补充冒泡排序双层循环与 swapped 提前终止\n    return nums;\n}`,
      C: `void bubbleSort(int nums[], int n) {\n    // TODO: 补充双层循环、相邻交换与 swapped 提前终止\n}`,
      Go: `func bubbleSort(nums []int) []int {\n    n := len(nums)\n    // TODO: 补充双层循环、交换与 swapped 提前终止\n    return nums\n}`,
    },
    reference: {
      Python: `def bubble_sort(nums):\n    n = len(nums)\n    for i in range(n - 1):\n        swapped = False\n        for j in range(n - 1 - i):\n            if nums[j] > nums[j + 1]:\n                nums[j], nums[j + 1] = nums[j + 1], nums[j]\n                swapped = True\n        if not swapped:\n            break\n    return nums`,
      JavaScript: `function solve(nums) {\n  const arr = [...nums];\n  for (let i = 0; i < arr.length - 1; i++) {\n    let swapped = false;\n    for (let j = 0; j < arr.length - 1 - i; j++) {\n      if (arr[j] > arr[j + 1]) {\n        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];\n        swapped = true;\n      }\n    }\n    if (!swapped) break;\n  }\n  return arr;\n}`,
    },
    testCases: [
      { label: "常规乱序", args: [[5, 2, 8, 1]], expected: [1, 2, 5, 8] },
      { label: "已有序数组", args: [[1, 2, 3, 4]], expected: [1, 2, 3, 4] },
      { label: "含重复与负数", args: [[3, -1, 3, 0]], expected: [-1, 0, 3, 3] },
      { label: "空数组边界", args: [[]], expected: [] },
    ],
    staticChecks: [
      { name: "双层循环结构", re: /for[\s\S]*for/i, reason: "缺少外层与内层双层循环。" },
      { name: "内层边界缩小 (- i)", re: /-\s*i\b|-\s*1\s*-\s*i/i, reason: "内层循环未按已归位数量（- i）缩小比较范围。" },
      { name: "相邻元素比较与交换", re: /\[\s*j\s*\+\s*1\s*\]/, reason: "未比较或交换相邻元素 a[j] 与 a[j+1]。" },
      { name: "提前终止判断 (break)", re: /\bbreak\b/i, reason: "建议添加无交换时的提前终止（break）逻辑。" },
    ],
  },
  {
    id: "p_binary",
    topic: "二分查找",
    topicKey: "binary_search",
    title: "标准有序数组二分查找",
    difficulty: "简单",
    duration: "5 分钟",
    passRate: "79%",
    languages: ["Python", "Java", "C++", "C", "JavaScript", "Go"],
    desc: "给定升序整型数组 nums 和目标值 target，若存在返回其下标，否则返回 -1。要求时间复杂度 O(log n)，注意循环条件与左右边界更新避免死循环。",
    examples: [
      { input: "nums = [2, 5, 8, 12, 16], target = 12", output: "3" },
      { input: "nums = [2, 5, 8, 12, 16], target = 9", output: "-1" },
    ],
    constraints: "数组严格升序，0 ≤ nums.length ≤ 10^5",
    hints: [
      "提示 1（方向）：先确定你的搜索区间是闭区间还是左闭右开，这决定了循环何时必须停止。",
      "提示 2（关键思路）：每次取中点与目标比较后，必须把已经确认不可能包含目标的那一半（含中点本身）排除掉。",
      "提示 3（具体边界）：闭区间用 while left <= right，中点 mid = left + (right - left) // 2，更新为 left = mid + 1 或 right = mid - 1。",
    ],
    templates: {
      Python: `def binary_search(nums, target):\n    left, right = 0, len(nums) - 1\n    # TODO: 补充 while 循环与左右边界收缩\n    return -1`,
      JavaScript: `function solve(nums, target) {\n  let left = 0, right = nums.length - 1;\n  // TODO: 补充 while (left <= right) 与中点比较\n  return -1;\n}`,
      Java: `public static int binarySearch(int[] nums, int target) {\n    int left = 0, right = nums.length - 1;\n    // TODO: 补充二分查找循环\n    return -1;\n}`,
      "C++": `int binarySearch(const vector<int>& nums, int target) {\n    int left = 0, right = (int)nums.size() - 1;\n    // TODO: 补充二分查找循环\n    return -1;\n}`,
      C: `int binarySearch(int nums[], int n, int target) {\n    int left = 0, right = n - 1;\n    // TODO: 补充二分查找循环\n    return -1;\n}`,
      Go: `func binarySearch(nums []int, target int) int {\n    left, right := 0, len(nums)-1\n    // TODO: 补充二分查找循环\n    return -1\n}`,
    },
    reference: {
      Python: `def binary_search(nums, target):\n    left, right = 0, len(nums) - 1\n    while left <= right:\n        mid = left + (right - left) // 2\n        if nums[mid] == target:\n            return mid\n        elif nums[mid] < target:\n            left = mid + 1\n        else:\n            right = mid - 1\n    return -1`,
      JavaScript: `function solve(nums, target) {\n  let left = 0, right = nums.length - 1;\n  while (left <= right) {\n    const mid = left + ((right - left) >> 1);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}`,
    },
    testCases: [
      { label: "目标存在（右半区）", args: [[2, 5, 8, 12, 16], 12], expected: 3 },
      { label: "目标存在（首元素）", args: [[2, 5, 8, 12, 16], 2], expected: 0 },
      { label: "目标不存在", args: [[2, 5, 8, 12, 16], 9], expected: -1 },
      { label: "空数组边界", args: [[], 5], expected: -1 },
    ],
    staticChecks: [
      { name: "闭区间循环条件", re: /while[\s\S]*<=/i, reason: "闭区间 [left, right] 应使用 left <= right 防止漏查单元素。" },
      { name: "中点计算 (mid)", re: /\bmid\b/i, reason: "未计算中点下标 mid。" },
      { name: "跳过 mid 缩区间", re: /mid\s*\+\s*1[\s\S]*mid\s*-\s*1|mid\s*-\s*1[\s\S]*mid\s*\+\s*1/i, reason: "左右边界更新需使用 mid + 1 和 mid - 1 以避免死循环。" },
      { name: "未命中返回 -1", re: /return\s+-1/i, reason: "循环结束未找到时应返回 -1。" },
    ],
  },
  {
    id: "p_avg_guard",
    topic: "代码体检与边界",
    topicKey: "zero_division",
    title: "修复平均分计算的除零与累加器缺陷",
    difficulty: "简单",
    duration: "4 分钟",
    passRate: "88%",
    languages: ["Python", "Java", "C++", "C", "JavaScript", "Go"],
    desc: "编写 calc_average(scores)：计算成绩列表的平均值。要求：① 累加器 total 必须在循环外初始化；② 当 scores 为空时安全返回 0（绝不触发除零异常）。",
    examples: [
      { input: "scores = [80, 90, 100]", output: "90" },
      { input: "scores = []", output: "0" },
    ],
    constraints: "0 ≤ scores.length ≤ 10^4",
    hints: [
      "提示 1（方向）：先考虑最极端的输入——如果传进来的是空列表，程序走到哪一步会直接崩溃？",
      "提示 2（关键思路）：在执行除法前先拦住空输入，同时检查累加变量的初始化位置是否在循环外部。",
      "提示 3（具体边界）：先判断长度是否为 0 并直接 return 0，再在循环外设 total = 0，循环结束后返回 total / len(scores)。",
    ],
    templates: {
      Python: `def calc_average(scores):\n    # TODO: 补充空列表保护与正确的循环累加\n    return 0`,
      JavaScript: `function solve(scores) {\n  // TODO: 先判断空数组，再累加求平均\n  return 0;\n}`,
      Java: `public static double calcAverage(int[] scores) {\n    // TODO: 判断空数组并累加求和\n    return 0;\n}`,
      "C++": `double calcAverage(const vector<int>& scores) {\n    // TODO: 判断空数组并累加求和\n    return 0.0;\n}`,
      C: `double calcAverage(int scores[], int n) {\n    // TODO: 判断 n <= 0 并累加求和\n    return 0.0;\n}`,
      Go: `func calcAverage(scores []float64) float64 {\n    // TODO: 判断 len(scores) == 0 并累加求和\n    return 0\n}`,
    },
    reference: {
      Python: `def calc_average(scores):\n    if not scores:\n        return 0\n    total = 0\n    for s in scores:\n        total += s\n    return total / len(scores)`,
      JavaScript: `function solve(scores) {\n  if (!scores || scores.length === 0) return 0;\n  let total = 0;\n  for (const s of scores) total += s;\n  return total / scores.length;\n}`,
    },
    testCases: [
      { label: "正常三门成绩", args: [[80, 90, 100]], expected: 90 },
      { label: "单元素列表", args: [[75]], expected: 75 },
      { label: "空列表除零防御", args: [[]], expected: 0 },
    ],
    staticChecks: [
      { name: "空列表前置守卫", re: /if[\s\S]*(?:==\s*0|!\s*scores|not\s+scores|empty|<= 0)[\s\S]*return/i, reason: "缺少在除法前的空列表守卫（if 空则直接 return 0）。" },
      { name: "循环外初始化累加器", re: /(?:total|sum)\s*=\s*0[\s\S]*for/i, reason: "累加器变量必须在 for 循环之前初始化为 0。" },
      { name: "除法求平均", re: /\/\s*(?:len\(|scores\.length|scores\.size|n\b)/i, reason: "缺少将总和除以元素个数的计算。" },
    ],
  },
  {
    id: "p_palindrome",
    topic: "双指针",
    topicKey: "palindrome",
    title: "双指针判断回文字符串",
    difficulty: "简单",
    duration: "5 分钟",
    passRate: "86%",
    languages: ["Python", "Java", "C++", "C", "JavaScript", "Go"],
    desc: "给定字符串 s，使用左右双指针（O(1) 额外空间）判断 s 是否为回文串（正读反读完全一致），返回布尔值。",
    examples: [
      { input: 's = "level"', output: "true" },
      { input: 's = "hello"', output: "false" },
    ],
    constraints: "0 ≤ s.length ≤ 10^5",
    hints: [
      "提示 1（方向）：不用额外开辟新字符串，想想从两端向中间靠拢该怎么逐对比较字符？",
      "提示 2（关键思路）：只要发现任意一对对称位置的字符不相等，就可以立刻得出结论，不必继续扫描。",
      "提示 3（具体边界）：初始化 left = 0、right = len(s) - 1，while left < right 内不相等即返回 False，相等则两端各收缩 1 步。",
    ],
    templates: {
      Python: `def is_palindrome(s):\n    left, right = 0, len(s) - 1\n    # TODO: 补充双指针向中间收缩比较\n    return True`,
      JavaScript: `function solve(s) {\n  let left = 0, right = s.length - 1;\n  // TODO: 补充双指针向中间收缩比较\n  return true;\n}`,
      Java: `public static boolean isPalindrome(String s) {\n    int left = 0, right = s.length() - 1;\n    // TODO: 补充双指针比较\n    return true;\n}`,
      "C++": `bool isPalindrome(const string& s) {\n    int left = 0, right = (int)s.size() - 1;\n    // TODO: 补充双指针比较\n    return true;\n}`,
      C: `int isPalindrome(const char* s, int n) {\n    int left = 0, right = n - 1;\n    // TODO: 补充双指针比较\n    return 1;\n}`,
      Go: `func isPalindrome(s string) bool {\n    left, right := 0, len(s)-1\n    // TODO: 补充双指针比较\n    return true\n}`,
    },
    reference: {
      Python: `def is_palindrome(s):\n    left, right = 0, len(s) - 1\n    while left < right:\n        if s[left] != s[right]:\n            return False\n        left += 1\n        right -= 1\n    return True`,
      JavaScript: `function solve(s) {\n  let left = 0, right = s.length - 1;\n  while (left < right) {\n    if (s[left] !== s[right]) return false;\n    left++;\n    right--;\n  }\n  return true;\n}`,
    },
    testCases: [
      { label: "奇数长度回文", args: ["level"], expected: true },
      { label: "偶数长度回文", args: ["abba"], expected: true },
      { label: "非回文串", args: ["hello"], expected: false },
      { label: "空串边界", args: [""], expected: true },
    ],
    staticChecks: [
      { name: "双指针收敛循环", re: /while[\s\S]*left\s*<\s*right/i, reason: "应使用 while (left < right) 让双指针向中间收敛。" },
      { name: "字符不等提前返回", re: /!=[\s\S]*return\s+(?:false|False|0)/i, reason: "发现左右字符不相等时应立即返回 False。" },
      { name: "指针向内移动", re: /(?:left\s*\+=|left\+\+)[\s\S]*(?:right\s*-=|right--)/i, reason: "每轮比较后需将 left 右移且 right 左移。" },
    ],
  },
  {
    id: "p_fib",
    topic: "递归与动态规划",
    topicKey: "fibonacci",
    title: "O(n) 迭代/记忆化求斐波那契第 n 项",
    difficulty: "中等",
    duration: "7 分钟",
    passRate: "74%",
    languages: ["Python", "Java", "C++", "C", "JavaScript", "Go"],
    desc: "计算斐波那契数列第 n 项（F(0)=0, F(1)=1, F(n)=F(n-1)+F(n-2)）。要求避免朴素递归的 O(2^n) 重复计算，用滚动变量或记忆化将复杂度降至 O(n)。",
    examples: [
      { input: "n = 6", output: "8" },
      { input: "n = 0", output: "0" },
    ],
    constraints: "0 ≤ n ≤ 45",
    hints: [
      "提示 1（方向）：直接递归为什么会超时？观察计算第 n 项时，真正需要记住的前面项有几项？",
      "提示 2（关键思路）：先处理最小的基准情况，再用两个滚动变量从小到大往前推，避免重复计算。",
      "提示 3（具体边界）：n <= 1 直接返回 n；维护前两项 a = 0, b = 1，从 2 迭代到 n 不断滚动更新为 (b, a + b)。",
    ],
    templates: {
      Python: `def fib(n):\n    if n <= 1:\n        return n\n    # TODO: 用 O(n) 滚动变量或记忆化计算第 n 项\n    return 0`,
      JavaScript: `function solve(n) {\n  if (n <= 1) return n;\n  // TODO: 用 O(n) 滚动变量计算第 n 项\n  return 0;\n}`,
      Java: `public static int fib(int n) {\n    if (n <= 1) return n;\n    // TODO: O(n) 滚动变量计算\n    return 0;\n}`,
      "C++": `int fib(int n) {\n    if (n <= 1) return n;\n    // TODO: O(n) 滚动变量计算\n    return 0;\n}`,
      C: `int fib(int n) {\n    if (n <= 1) return n;\n    // TODO: O(n) 滚动变量计算\n    return 0;\n}`,
      Go: `func fib(n int) int {\n    if n <= 1 {\n        return n\n    }\n    // TODO: O(n) 滚动变量计算\n    return 0\n}`,
    },
    reference: {
      Python: `def fib(n):\n    if n <= 1:\n        return n\n    a, b = 0, 1\n    for _ in range(2, n + 1):\n        a, b = b, a + b\n    return b`,
      JavaScript: `function solve(n) {\n  if (n <= 1) return n;\n  let a = 0, b = 1;\n  for (let i = 2; i <= n; i++) {\n    [a, b] = [b, a + b];\n  }\n  return b;\n}`,
    },
    testCases: [
      { label: "n = 0 边界", args: [0], expected: 0 },
      { label: "n = 1 边界", args: [1], expected: 1 },
      { label: "n = 6", args: [6], expected: 8 },
      { label: "n = 10", args: [10], expected: 55 },
    ],
    staticChecks: [
      { name: "基准情况处理", re: /if\s*\(?n\s*<=\s*1/i, reason: "需处理 n <= 1 的基准边界。" },
      { name: "迭代或记忆化避免指数爆炸", re: /\b(?:for|while|memo|dp|cache)\b/i, reason: "请使用循环迭代或记忆化数组避免 O(2^n) 重复计算。" },
      { name: "状态转移求和", re: /\+/, reason: "缺少前两项相加的状态转移公式。" },
    ],
  },
  {
    id: "p_sql",
    topic: "安全编码",
    topicKey: "sql_injection",
    title: "用参数化查询改写存在 SQL 注入的登录接口",
    difficulty: "中等",
    duration: "5 分钟",
    passRate: "81%",
    languages: ["Python", "Java", "C++", "JavaScript", "Go"],
    desc: "将字符串拼接的 SQL 登录语句改写为参数化查询（占位符 ? 或 %s / $1），确保即使输入 `' OR '1'='1` 也绝不会绕过登录校验。",
    examples: [
      { input: "username = \"admin' OR '1'='1\", password = \"xxx\"", output: "参数作为纯数据绑定，无法篡改 SQL 语法树" },
    ],
    constraints: "严禁使用 +、f-string 或模板字符串直接拼接用户输入到 SQL 中",
    hints: [
      "提示 1（方向）：思考 SQL 注入的根源——为什么用户输入的一段字符串能改变原本的 SQL 查询逻辑？",
      "提示 2（关键思路）：把 SQL 语句结构和用户输入数据彻底分离，不要用字符串拼接去组装查询。",
      "提示 3（具体边界）：在 SQL 中使用参数占位符（? / %s / $1），并将 (username, password) 作为独立参数传给 execute。",
    ],
    templates: {
      Python: `def safe_login(cursor, username, password):\n    # TODO: 改写为参数化查询，严禁字符串拼接\n    sql = "SELECT * FROM users WHERE username = ? AND password = ?"\n    return None`,
      JavaScript: `function solve(db, username, password) {\n  // TODO: 使用占位符 ? 并以数组传入参数\n  return null;\n}`,
      Java: `PreparedStatement safeLogin(Connection conn, String username, String password) throws Exception {\n    // TODO: 使用 PreparedStatement 与 setString 绑定参数\n    return null;\n}`,
      "C++": `void safeLogin(sqlite3* db, const string& user, const string& pwd) {\n    // TODO: 使用 sqlite3_prepare_v2 与 sqlite3_bind_text\n}`,
      Go: `func safeLogin(db *sql.DB, username, password string) *sql.Row {\n    // TODO: 使用 db.QueryRow 占位符传参\n    return nil\n}`,
    },
    reference: {
      Python: `def safe_login(cursor, username, password):\n    sql = "SELECT id, username FROM users WHERE username = ? AND password_hash = ?"\n    cursor.execute(sql, (username, password))\n    return cursor.fetchone()`,
      JavaScript: `function solve(db, username, password) {\n  const sql = "SELECT id, username FROM users WHERE username = ? AND password_hash = ?";\n  return db.query(sql, [username, password]);\n}`,
    },
    testCases: [
      { label: "禁用 SQL 字符串拼接", args: [], expected: true },
      { label: "使用参数占位符", args: [], expected: true },
      { label: "独立传递参数列表", args: [], expected: true },
    ],
    staticChecks: [
      { name: "无字符串拼接注入风险", re: /^(?!.*SELECT[\s\S]*(\+\s*(?:username|password)|f["']|\$\{)).*$/is, reason: "检测到仍在使用字符串拼接构造 SQL，存在注入风险。" },
      { name: "使用参数占位符 (? / %s / $1)", re: /\?|%s|\$1/i, reason: "SQL 语句中缺少参数占位符（?、%s 或 $1）。" },
      { name: "调用绑定参数执行", re: /execute\s*\([^)]*,|query\s*\([^)]*,|setString|bind_text|QueryRow\s*\([^)]*,/i, reason: "未将用户输入作为独立参数绑定到查询执行方法中。" },
    ],
  },
];

export function loadPracticeState() {
  try {
    const raw = localStorage.getItem(PRACTICE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
      drafts: parsed.drafts && typeof parsed.drafts === "object" ? parsed.drafts : {},
    };
  } catch {
    return { completedIds: [], wrongIds: [], recentIds: [], drafts: {} };
  }
}

export function savePracticeState(state) {
  try {
    localStorage.setItem(PRACTICE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota error
  }
}

export function matchProblemByTopic(text = "") {
  if (/冒泡|bubble/i.test(text)) return PRACTICE_PROBLEMS.find((p) => p.id === "p_bubble");
  if (/二分|折半|binary/i.test(text)) return PRACTICE_PROBLEMS.find((p) => p.id === "p_binary");
  if (/回文|palindrome/i.test(text)) return PRACTICE_PROBLEMS.find((p) => p.id === "p_palindrome");
  if (/斐波那契|fibonacci|递归/i.test(text)) return PRACTICE_PROBLEMS.find((p) => p.id === "p_fib");
  if (/SQL|注入|登录/i.test(text)) return PRACTICE_PROBLEMS.find((p) => p.id === "p_sql");
  if (/平均分|除零|ZeroDivision|len\(/i.test(text)) return PRACTICE_PROBLEMS.find((p) => p.id === "p_avg_guard");
  return PRACTICE_PROBLEMS[0];
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * 判题引擎：JavaScript 支持浏览器沙箱实跑全部测试用例；其他语言执行结构+边界规则校验并逐条反馈。
 */
export function evaluateSubmission(problem, language, code) {
  const trimmed = (code || "").trim();
  const template = (problem.templates[language] || "").trim();
  if (!trimmed || trimmed === template) {
    return {
      passed: false,
      summary: "你还没有修改初始代码模板，请先补全 TODO 部分再运行或提交。",
      results: problem.testCases.map((tc) => ({
        label: tc.label,
        ok: false,
        detail: "代码尚未完成",
      })),
    };
  }

  // JavaScript 可直接在浏览器中真实运行用例（非 SQL 题）
  if (language === "JavaScript" && problem.id !== "p_sql") {
    try {
      const runner = new Function(`${trimmed}\nreturn typeof solve === "function" ? solve : null;`);
      const fn = runner();
      if (typeof fn !== "function") {
        return {
          passed: false,
          summary: "未找到入口函数 solve(...)，请保留函数名 solve。",
          results: problem.testCases.map((tc) => ({ label: tc.label, ok: false, detail: "缺少 solve 函数" })),
        };
      }
      const results = problem.testCases.map((tc) => {
        try {
          const clonedArgs = JSON.parse(JSON.stringify(tc.args));
          const actual = fn(...clonedArgs);
          const ok = deepEqual(actual, tc.expected);
          return {
            label: tc.label,
            ok,
            detail: ok
              ? `输出 ${JSON.stringify(actual)}`
              : `期望 ${JSON.stringify(tc.expected)}，实际得到 ${JSON.stringify(actual)}`,
          };
        } catch (err) {
          return { label: tc.label, ok: false, detail: `运行异常：${err.message}` };
        }
      });
      const passedCount = results.filter((r) => r.ok).length;
      const allOk = passedCount === results.length;
      return {
        passed: allOk,
        summary: allOk
          ? `全部 ${results.length}/${results.length} 组用例真实运行通过！`
          : `通过 ${passedCount}/${results.length} 组用例，请查看下方失败用例并结合提示修改。`,
        results,
      };
    } catch (err) {
      return {
        passed: false,
        summary: `语法错误：${err.message}`,
        results: problem.testCases.map((tc) => ({ label: tc.label, ok: false, detail: err.message })),
      };
    }
  }

  // 其他语言（Python / Java / C++ / C / Go）与 SQL 题：逐项校验核心算法结构与边界防御
  const results = problem.staticChecks.map((chk) => {
    const ok = chk.re.test(trimmed);
    return {
      label: chk.name,
      ok,
      detail: ok ? "检测通过" : chk.reason,
    };
  });
  const passedCount = results.filter((r) => r.ok).length;
  const allOk = passedCount === results.length;
  return {
    passed: allOk,
    summary: allOk
      ? `${language} 核心逻辑与边界检查全部通过（${passedCount}/${results.length}）！`
      : `通过 ${passedCount}/${results.length} 项检查，请重点修复未通过项后再提交。`,
    results,
  };
}

/**
 * 渲染并挂载完整的实战训练工作台（题库卡片、筛选、换一题、答题区、分层提示、判题反馈、错题本）
 */
export function createPracticeController({ modalEl, bodyEl, wrongBadgeEl, ptabWrongEl, ptabDoneEl, getLanguage, onLanguageChange }) {
  let state = loadPracticeState();
  let activeTab = "all"; // all | wrong | done
  let filterTopic = "全部";
  let filterDiff = "全部";
  let activeProblemId = null;
  let revealedHints = 0;
  let lastEval = null;
  let showRef = false;

  const syncBadges = () => {
    const w = state.wrongIds.length;
    const d = state.completedIds.length;
    if (wrongBadgeEl) {
      wrongBadgeEl.textContent = String(w);
      wrongBadgeEl.hidden = w === 0;
    }
    if (ptabWrongEl) ptabWrongEl.textContent = String(w);
    if (ptabDoneEl) ptabDoneEl.textContent = String(d);
  };

  const getFilteredList = () => {
    return PRACTICE_PROBLEMS.filter((p) => {
      if (activeTab === "wrong" && !state.wrongIds.includes(p.id)) return false;
      if (activeTab === "done" && !state.completedIds.includes(p.id)) return false;
      if (filterTopic !== "全部" && p.topic !== filterTopic) return false;
      if (filterDiff !== "全部" && p.difficulty !== filterDiff) return false;
      return true;
    });
  };

  const renderListView = () => {
    const topics = ["全部", ...new Set(PRACTICE_PROBLEMS.map((p) => p.topic))];
    const diffs = ["全部", "简单", "中等"];
    const list = getFilteredList();
    const curLang = getLanguage();

    bodyEl.innerHTML = "";

    // 筛选条 + 换一题
    const bar = document.createElement("div");
    bar.className = "practice-filter-bar";

    const topicSel = document.createElement("select");
    topicSel.className = "p-select";
    topicSel.setAttribute("aria-label", "按知识点筛选");
    for (const t of topics) {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = `知识点：${t}`;
      if (t === filterTopic) opt.selected = true;
      topicSel.appendChild(opt);
    }
    topicSel.addEventListener("change", () => {
      filterTopic = topicSel.value;
      render();
    });

    const diffSel = document.createElement("select");
    diffSel.className = "p-select";
    diffSel.setAttribute("aria-label", "按难度筛选");
    for (const d of diffs) {
      const opt = document.createElement("option");
      opt.value = d;
      opt.textContent = `难度：${d}`;
      if (d === filterDiff) opt.selected = true;
      diffSel.appendChild(opt);
    }
    diffSel.addEventListener("change", () => {
      filterDiff = diffSel.value;
      render();
    });

    const randomBtn = document.createElement("button");
    randomBtn.type = "button";
    randomBtn.className = "p-btn";
    randomBtn.innerHTML = `<svg class="ic xs" aria-hidden="true"><use href="#ic-refresh"/></svg><span>随机抽一题</span>`;
    randomBtn.addEventListener("click", () => {
      const pool = list.length ? list : PRACTICE_PROBLEMS;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      openProblem(pick.id);
    });

    bar.append(topicSel, diffSel, randomBtn);
    bodyEl.appendChild(bar);

    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "practice-empty";
      empty.textContent =
        activeTab === "wrong"
          ? "错题本目前是空的——做错或未通过判题的题目会自动收进来，方便你随时重练。"
          : "当前筛选条件下暂无题目，切换筛选条件试试。";
      bodyEl.appendChild(empty);
      return;
    }

    const grid = document.createElement("div");
    grid.className = "practice-grid";

    for (const p of list) {
      const isDone = state.completedIds.includes(p.id);
      const isWrong = state.wrongIds.includes(p.id);
      const card = document.createElement("article");
      card.className = "p-card";
      card.innerHTML = `
        <div class="p-card-top">
          <span class="p-tag">${p.topic}</span>
          <span class="p-diff diff-${p.difficulty === "简单" ? "easy" : "med"}">${p.difficulty}</span>
          ${isDone ? '<span class="p-status done">已通过</span>' : isWrong ? '<span class="p-status wrong">待订正</span>' : '<span class="p-status">未练习</span>'}
        </div>
        <h3 class="p-card-title">${p.title}</h3>
        <p class="p-card-desc">${p.desc}</p>
        <div class="p-card-meta">
          <span>预计 ${p.duration}</span>
          <span>通过率 ${p.passRate}</span>
          <span>默认 ${p.languages.includes(curLang) ? curLang : p.languages[0]}</span>
        </div>
        <div class="p-card-foot">
          <button type="button" class="p-btn primary">${isWrong ? "重新订正" : isDone ? "再练一遍" : "开始挑战"}</button>
        </div>
      `;
      card.querySelector("button").addEventListener("click", () => openProblem(p.id));
      grid.appendChild(card);
    }

    bodyEl.appendChild(grid);
  };

  const renderDetailView = () => {
    const p = PRACTICE_PROBLEMS.find((x) => x.id === activeProblemId) || PRACTICE_PROBLEMS[0];
    let curLang = getLanguage();
    const unsupported = !p.languages.includes(curLang);
    if (unsupported) curLang = p.languages[0];

    const draftKey = `${p.id}::${curLang}`;
    const savedCode = state.drafts[draftKey] ?? p.templates[curLang] ?? "";

    bodyEl.innerHTML = "";

    // 顶部导航条
    const nav = document.createElement("div");
    nav.className = "p-detail-nav";

    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "p-btn";
    backBtn.innerHTML = `<svg class="ic xs" aria-hidden="true"><use href="#ic-back"/></svg><span>返回题库</span>`;
    backBtn.addEventListener("click", () => {
      activeProblemId = null;
      render();
    });

    const swapBtn = document.createElement("button");
    swapBtn.type = "button";
    swapBtn.className = "p-btn";
    swapBtn.innerHTML = `<svg class="ic xs" aria-hidden="true"><use href="#ic-refresh"/></svg><span>换一题</span>`;
    swapBtn.addEventListener("click", () => {
      const others = PRACTICE_PROBLEMS.filter((x) => x.id !== p.id);
      const next = others[Math.floor(Math.random() * others.length)];
      openProblem(next.id);
    });

    const langSel = document.createElement("select");
    langSel.className = "p-select";
    langSel.setAttribute("aria-label", "题目编程语言");
    for (const lang of p.languages) {
      const opt = document.createElement("option");
      opt.value = lang;
      opt.textContent = lang;
      if (lang === curLang) opt.selected = true;
      langSel.appendChild(opt);
    }
    langSel.addEventListener("change", () => {
      onLanguageChange(langSel.value);
      lastEval = null;
      render();
    });

    nav.append(backBtn, langSel, swapBtn);
    bodyEl.appendChild(nav);

    if (unsupported) {
      const warn = document.createElement("div");
      warn.className = "p-notice";
      warn.textContent = `当前题目暂不支持 ${getLanguage()}，已自动切换为 ${curLang}。`;
      bodyEl.appendChild(warn);
    }

    const split = document.createElement("div");
    split.className = "p-detail-split";

    // 左列：题面、示例、约束与分层提示
    const left = document.createElement("div");
    left.className = "p-detail-left";
    left.innerHTML = `
      <div class="p-card-top">
        <span class="p-tag">${p.topic}</span>
        <span class="p-diff diff-${p.difficulty === "简单" ? "easy" : "med"}">${p.difficulty}</span>
        <span class="p-meta-inline">预计 ${p.duration}</span>
      </div>
      <h3 class="p-detail-title">${p.title}</h3>
      <p class="p-detail-desc">${p.desc}</p>
      <div class="p-subhead">输入输出示例</div>
      ${p.examples
        .map(
          (ex) =>
            `<div class="p-example"><div><strong>输入：</strong><code>${ex.input}</code></div><div><strong>输出：</strong><code>${ex.output}</code></div></div>`
        )
        .join("")}
      <div class="p-subhead">约束条件</div>
      <div class="p-constraint">${p.constraints}</div>
    `;

    // 分层提示区
    const hintBox = document.createElement("div");
    hintBox.className = "p-hints";
    if (revealedHints > 0) {
      for (let i = 0; i < Math.min(revealedHints, p.hints.length); i++) {
        const item = document.createElement("div");
        item.className = "p-hint-item";
        item.textContent = p.hints[i];
        hintBox.appendChild(item);
      }
    }
    left.appendChild(hintBox);

    // 右列：代码编辑区 + 运行/提交/提示按钮 + 判题结果
    const right = document.createElement("div");
    right.className = "p-detail-right";

    const editor = document.createElement("textarea");
    editor.className = "p-editor";
    editor.spellcheck = false;
    editor.value = savedCode;
    editor.setAttribute("aria-label", "实战代码编辑区");
    editor.addEventListener("input", () => {
      state.drafts[draftKey] = editor.value;
      savePracticeState(state);
    });

    const actions = document.createElement("div");
    actions.className = "p-actions";

    const hintBtn = document.createElement("button");
    hintBtn.type = "button";
    hintBtn.className = "p-btn";
    hintBtn.innerHTML = `<svg class="ic xs" aria-hidden="true"><use href="#ic-bulb"/></svg><span>查看提示 (${revealedHints}/${p.hints.length})</span>`;
    hintBtn.disabled = revealedHints >= p.hints.length;
    hintBtn.addEventListener("click", () => {
      if (revealedHints < p.hints.length) {
        revealedHints += 1;
        render();
      }
    });

    const runBtn = document.createElement("button");
    runBtn.type = "button";
    runBtn.className = "p-btn";
    runBtn.innerHTML = `<svg class="ic xs" aria-hidden="true"><use href="#ic-play"/></svg><span>运行自测</span>`;
    runBtn.addEventListener("click", () => {
      lastEval = evaluateSubmission(p, curLang, editor.value);
      render();
    });

    const submitBtn = document.createElement("button");
    submitBtn.type = "button";
    submitBtn.className = "p-btn primary";
    submitBtn.innerHTML = `<svg class="ic xs" aria-hidden="true"><use href="#ic-check"/></svg><span>提交判题</span>`;
    submitBtn.addEventListener("click", () => {
      lastEval = evaluateSubmission(p, curLang, editor.value);
      state.recentIds = [p.id, ...state.recentIds.filter((x) => x !== p.id)].slice(0, 10);
      if (lastEval.passed) {
        if (!state.completedIds.includes(p.id)) state.completedIds.push(p.id);
        state.wrongIds = state.wrongIds.filter((x) => x !== p.id);
      } else {
        if (!state.wrongIds.includes(p.id)) state.wrongIds.push(p.id);
      }
      savePracticeState(state);
      syncBadges();
      render();
    });

    actions.append(hintBtn, runBtn, submitBtn);
    right.append(editor, actions);

    // 判题反馈区 + 参考答案入口
    if (lastEval) {
      const resBox = document.createElement("div");
      resBox.className = `p-eval-box ${lastEval.passed ? "ok" : "fail"}`;
      resBox.innerHTML = `
        <div class="p-eval-head">${lastEval.summary}</div>
        <div class="p-eval-list">
          ${lastEval.results
            .map(
              (r) =>
                `<div class="p-eval-row ${r.ok ? "ok" : "fail"}"><strong>${r.ok ? "通过" : "未通过"} · ${r.label}</strong><span>${r.detail}</span></div>`
            )
            .join("")}
        </div>
      `;

      const refWrap = document.createElement("div");
      refWrap.className = "p-ref-wrap";
      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "p-btn";
      refBtn.textContent = showRef ? "收起参考答案" : "查看参考答案";
      refBtn.addEventListener("click", () => {
        showRef = !showRef;
        render();
      });
      refWrap.appendChild(refBtn);

      if (showRef) {
        const refCode = p.reference[curLang] || p.reference.Python || "";
        const pre = document.createElement("pre");
        pre.className = "p-ref-code";
        pre.textContent = refCode;
        refWrap.appendChild(pre);
      }

      resBox.appendChild(refWrap);
      right.appendChild(resBox);
    }

    split.append(left, right);
    bodyEl.appendChild(split);
  };

  const render = () => {
    syncBadges();
    if (activeProblemId) renderDetailView();
    else renderListView();
  };

  const openProblem = (problemId) => {
    activeProblemId = problemId;
    revealedHints = 0;
    lastEval = null;
    showRef = false;
    modalEl.hidden = false;
    render();
  };

  const openModal = ({ tab = "all", topicText = "" } = {}) => {
    activeTab = tab;
    modalEl.querySelectorAll(".ptab").forEach((b) => {
      const on = b.dataset.ptab === activeTab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    if (topicText) {
      const matched = matchProblemByTopic(topicText);
      if (matched) {
        openProblem(matched.id);
        return;
      }
    }
    activeProblemId = null;
    modalEl.hidden = false;
    render();
  };

  const closeModal = () => {
    modalEl.hidden = true;
  };

  modalEl.querySelectorAll(".ptab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.ptab;
      activeProblemId = null;
      modalEl.querySelectorAll(".ptab").forEach((b) => {
        const on = b.dataset.ptab === activeTab;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
      });
      render();
    });
  });

  syncBadges();
  return { openModal, openProblem, closeModal, syncBadges };
}
