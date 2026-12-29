import type { Method } from './types'

export type Lang = 'he' | 'en'

const en = {
  // Navigation
  overview: 'Overview', history: 'History', ahead: 'Ahead', goals: 'Goals', settings: 'Settings',
  // Common
  add: 'Add', save: 'Save', cancel: 'Cancel', edit: 'Edit', close: 'Close', remove: 'Delete', removeSure: 'Tap again to delete',
  income: 'Income', expense: 'Expense', expenses: 'Expenses', saved: 'Saved', joint: 'Joint', everyone: 'Everyone', all: 'All', loading: 'Loading…',
  prevMonth: 'Previous month', nextMonth: 'Next month', showTable: 'Show as table', showChart: 'Show as chart', month: 'Month',
  method: 'Payment method', receivedVia: 'How it arrived', allMethods: 'All payment methods', howPaid: 'How you paid',
  methods: { credit_card: 'Credit card', debit_card: 'Debit card', bank_transfer: 'Bank transfer', direct_debit: 'Direct debit', cash: 'Cash', app: 'Bit or PayBox', check: 'Cheque', other: 'Other' } as Record<Method, string>,
  savingsGoals: 'Savings goals', intoGoal: (g: string) => `Into ${g}`, outOfGoal: (g: string) => `From ${g}`, inGoalsNote: (a: string) => `including ${a} in goals`, setTarget: 'Set how much to save each month', changeTarget: 'Change savings target', goalRemoveHint: 'Deleting a goal also removes its deposits from your income and expenses.',
  // Sign in
  tagline: 'One shared pot, both of you in the picture.',
  taglineMore: 'See what is free to spend this month, what is still to come, and how much you are saving.',
  signIn: 'Sign in', signUp: 'Create account', email: 'Email', password: 'Password', passwordHint: 'At least 8 characters',
  haveAccount: 'I already have an account', needAccount: 'I need an account', forgot: 'I forgot my password',
  resetSent: 'Check your email for a link to choose a new password.', confirmSent: 'Check your email for a link to confirm your address, then sign in here.',
  newPassword: 'New password', savePassword: 'Save password', enterEmailFirst: 'Enter your email first.',
  // Set up
  welcome: 'Set up your household', yourName: 'Your name', householdName: 'Household name', householdPlaceholder: 'The Levi family',
  startNew: 'Start a household', joinExisting: 'Join with a code', inviteCode: 'Invite code', join: 'Join household', create: 'Create household',
  joinHint: 'Your partner can find the code under Settings.', signOut: 'Sign out',
  // Overview
  freeToSpend: 'Free to spend', freeIn: (m: string) => `Free to spend in ${m}`, leftIn: (m: string) => `Left over in ${m}`, shortIn: (m: string) => `Short in ${m}`,
  perDay: (a: string, d: number) => d === 1 ? `${a} for today, the last day of the month` : `About ${a} a day for the next ${d} days`,
  overBy: 'Spending, bills to come and your savings target add up to more than your income this month.',
  addIncomeFirst: 'Add your income and this shows what you can spend.', addIncome: 'Add income',
  spent: 'Spent', toPay: 'Still to pay', toSave: 'Set aside to save', free: 'Free', monthIncome: (a: string) => `of ${a} income`,
  yearTitle: (y: number) => `${y} so far`, yearPlain: (y: number) => `${y}`, savingsRate: (p: string) => `${p} of income`,
  byYearEnd: 'By the end of December', projectedSaved: 'Expected savings', projectionNote: (a: string) => `Counts your recurring and planned items, plus ${a} a month of everyday spending, which is typical for you.`,
  projectionNoHistory: 'Counts only your recurring and planned items for now. After one full month of records it will include everyday spending too.',
  monthByMonth: 'Month by month', expected: 'Still expected', whereItGoes: (m: string) => `Where the money went in ${m}`,
  ofBudget: (a: string) => `of ${a}`, overBudget: (a: string) => `${a} over`, usually: (a: string) => `usually ${a}`, noSpending: 'No expenses in this month yet.',
  whoPaid: 'Who paid', comingUp: 'Coming up', seeAll: 'See all', nothingAhead: 'Nothing planned for the next 30 days.', waysToSave: 'Ways to save',
  tipOver: (c: string, a: string) => `${c} is ${a} over budget this month, counting bills still to come.`,
  tipPace: (c: string, a: string) => `At this pace, ${c} will end the month ${a} over budget.`,
  tipUsual: (c: string, a: string) => `You've spent ${a} more than usual on ${c} this month.`,
  tipBig: (a: string, n: number, d: string, p: string) => `${n === 1 ? 'A one-off expense' : `${n} one-off expenses`} of ${a} ${n === 1 ? 'is' : 'are'} coming by ${d}. Putting aside ${p} a month covers ${n === 1 ? 'it' : 'them'}.`,
  tipGoals: (n: string, s: string) => `Your goals need ${n} a month, and you've been saving ${s}. Move a date or trim a category to close the gap.`,
  tipSubs: (n: number, a: string) => `Your ${n} subscriptions cost ${a} a year. Is there one you no longer use?`,
  tipTrim: (c: string, a: string) => `Spending 20% less on ${c} would save about ${a} a year.`,
  tipStreak: (n: number) => `You've spent less than you earned ${n} months in a row. Well done, both of you.`,
  noTips: 'Tips appear here once you have some expenses and budgets.',
  // Entry form
  addExpense: 'Add expense', addIncomeTitle: 'Add income', editExpense: 'Edit expense', editIncome: 'Edit income', amount: 'Amount', totalAmount: 'Total price', category: 'Category', date: 'Date', firstDate: 'First payment',
  note: 'Note', name: 'Name', notePlaceholder: 'What was it for?', paidBy: 'Paid by', receivedBy: 'Received by', repeats: 'Repeats',
  once: 'Just once', monthly: 'Every month', every2: 'Every 2 months', every3: 'Every 3 months', every6: 'Every 6 months', yearly: 'Every year', installments: 'Installments',
  payments: 'Number of payments', installmentPlan: (n: number, a: string) => `${n} monthly payments of ${a}`,
  futureHint: 'This date is in the future, so it goes under Ahead until you mark it as paid.',
  backfillHint: 'Dates that have already passed will be added to your history.',
  recurringEditHint: 'Changes apply from the next payment on. Past entries stay as they are.',
  needAmount: 'Enter an amount above zero.', needCategory: 'Choose a category.', needName: 'Give it a name, so you both recognise it.', needPayments: 'Enter between 2 and 120 payments.', needDate: 'Choose a date.',
  // History
  search: 'Search notes', allCategories: 'All categories', exportCsv: 'Download for Excel', nothingFound: 'No entries match.', emptyMonth: 'Nothing recorded this month.', recurringTag: 'Recurring',
  // Ahead
  dueNow: 'Did these happen?', markPaid: 'Yes, paid', markReceived: 'Yes, received', nextMonths: 'The next 12 months', planExpense: 'Plan an expense', emptyAhead: 'Add a holiday, a car test or a big purchase with a future date, and it will count in your plan.',
  recurringTitle: 'Recurring', perMonthTotal: (a: string) => `${a} a month on average`, nextOn: (d: string) => `next on ${d}`, paymentOf: (n: number, t: number) => `payment ${n} of ${t}`, stop: 'Stop', stopSure: 'Tap again to stop', noRecurring: 'Add salaries, rent, bills and subscriptions once, and they repeat on their own.',
  net: 'Net',
  // Goals
  newGoal: 'New goal', editGoal: 'Edit goal', goalName: 'What are you saving for?', goalPlaceholder: 'Emergency fund', target: 'Target amount', by: 'By when (optional)', putIn: 'Add money', takeOut: 'Take out',
  goalOf: (a: string) => `of ${a}`, needPerMonth: (a: string, d: string) => `Put in ${a} a month to get there by ${d}.`, goalEta: (d: string) => `At your current pace you'll get there in ${d}.`, goalDone: 'You got there!', goalLate: (d: string) => `The date you set, ${d}, has passed.`, goalStart: 'Add your first deposit to see when you will get there.',
  emptyGoals: 'Pick something to save for. An emergency fund that covers three months of expenses is a good first goal.', emergencySize: (a: string) => `Based on your records, that is about ${a}.`,
  notEnoughInGoal: (a: string) => `This goal only holds ${a}.`, goalsNote: 'Goals show how your savings are split. Putting money in counts as an expense, and taking it out counts as income.', lastDeposits: 'Latest', totalSaved: 'In all goals',
  // Settings
  plan: 'Monthly plan', savingsTarget: 'How much do you want to save each month?', savingsTargetHint: 'It is taken off "Free to spend" before anything else.',
  people: 'Who is in the household', you: 'you', inviteTitle: 'Invite your partner', inviteText: 'Send this link. It works once and lasts 7 days.', makeInvite: 'Create invite link', copyLink: 'Copy link', copied: 'Copied', shareLink: 'Share', orCode: 'Or enter this code:',
  budgets: 'Categories and budgets', budget: 'Monthly budget', noBudget: 'No budget', newCategory: 'New category', icon: 'Icon', hide: 'Hide', unhide: 'Show again', hidden: 'Hidden', preferences: 'Preferences', language: 'Language', currency: 'Currency', currencyHint: 'Changes the symbol only. Amounts are not converted.',
  // Errors
  errOffline: 'Could not reach the server. Check your connection and try again.', errConflict: 'This was changed on another device while you had it open. You are now seeing the latest version, so make your change again.',
  errGeneric: 'That did not work. Try again.', errLogin: 'Wrong email or password.', errExists: 'There is already an account with this email. Sign in instead.', errWeak: 'Choose a password of at least 8 characters.', errNotConfirmed: 'Confirm your email first, using the link we sent you.', errRate: 'Too many attempts. Wait a few minutes and try again.', errEmailSend: 'The confirmation email could not be sent.', errEmailInvalid: 'Check the email address.',
  bad_code: 'This code is wrong, already used or expired. Ask your partner for a new one.', household_not_empty: 'You already have a household with records in it, so you cannot join another one.', already_in_household: 'You are already in this household.',
  reload: 'Try again', live: 'Live', reconnecting: 'Reconnecting…',
  cat: { housing: 'Housing', bills: 'Household bills', groceries: 'Groceries', eating_out: 'Eating out', transport: 'Car and transport', health: 'Health', kids: 'Children', insurance: 'Insurance', communication: 'Phone and internet', subscriptions: 'Subscriptions', clothing: 'Clothing', fun: 'Going out', travel: 'Holidays', gifts: 'Gifts and events', personal: 'Personal care', other_expense: 'Other', salary: 'Salary', bonus: 'Bonus', benefits: 'Benefits', other_income: 'Other income' } as Record<string, string>,
}

export type Strings = typeof en

const he: Strings = {
  overview: 'מבט כללי', history: 'תנועות', ahead: 'צפוי', goals: 'יעדים', settings: 'הגדרות',
  add: 'הוספה', save: 'שמירה', cancel: 'ביטול', edit: 'עריכה', close: 'סגירה', remove: 'מחיקה', removeSure: 'ללחוץ שוב למחיקה',
  income: 'הכנסה', expense: 'הוצאה', expenses: 'הוצאות', saved: 'נחסך', joint: 'משותף', everyone: 'כולם', all: 'הכול', loading: 'טוען…',
  prevMonth: 'החודש הקודם', nextMonth: 'החודש הבא', showTable: 'הצגה כטבלה', showChart: 'הצגה כתרשים', month: 'חודש',
  method: 'אמצעי תשלום', receivedVia: 'איך זה התקבל', allMethods: 'כל אמצעי התשלום', howPaid: 'איך שילמתם',
  methods: { credit_card: 'כרטיס אשראי', debit_card: 'כרטיס דביט', bank_transfer: 'העברה בנקאית', direct_debit: 'הוראת קבע', cash: 'מזומן', app: 'ביט או פייבוקס', check: 'צ׳ק', other: 'אחר' },
  savingsGoals: 'יעדי חיסכון', intoGoal: (g) => `הפקדה ליעד: ${g}`, outOfGoal: (g) => `משיכה מהיעד: ${g}`, inGoalsNote: (a) => `כולל ${a} ביעדים`, setTarget: 'כמה תרצו לחסוך בכל חודש?', changeTarget: 'שינוי יעד החיסכון החודשי', goalRemoveHint: 'מחיקת יעד מוחקת גם את ההפקדות שלו מההכנסות ומההוצאות.',
  tagline: 'קופה אחת, ושניכם בתמונה.',
  taglineMore: 'כמה פנוי להוציא החודש, מה עוד צפוי לרדת, וכמה אתם חוסכים.',
  signIn: 'כניסה', signUp: 'יצירת חשבון', email: 'אימייל', password: 'סיסמה', passwordHint: 'לפחות 8 תווים',
  haveAccount: 'כבר יש לי חשבון', needAccount: 'אין לי עדיין חשבון', forgot: 'שכחתי את הסיסמה',
  resetSent: 'שלחנו לך אימייל עם קישור לבחירת סיסמה חדשה.', confirmSent: 'שלחנו לך אימייל עם קישור לאישור הכתובת. אחרי האישור אפשר להיכנס כאן.',
  newPassword: 'סיסמה חדשה', savePassword: 'שמירת הסיסמה', enterEmailFirst: 'קודם צריך למלא אימייל.',
  welcome: 'מקימים את משק הבית', yourName: 'השם שלך', householdName: 'שם משק הבית', householdPlaceholder: 'משפחת לוי',
  startNew: 'משק בית חדש', joinExisting: 'הצטרפות עם קוד', inviteCode: 'קוד הזמנה', join: 'הצטרפות', create: 'יצירת משק בית',
  joinHint: 'הקוד מופיע אצל בן או בת הזוג בהגדרות.', signOut: 'יציאה',
  freeToSpend: 'פנוי להוצאה', freeIn: (m) => `פנוי להוצאה ב${m}`, leftIn: (m) => `נשאר ב${m}`, shortIn: (m) => `חסר ב${m}`,
  perDay: (a, d) => d === 1 ? `${a} להיום, היום האחרון בחודש` : d === 2 ? `בערך ${a} ליום, ליומיים הקרובים` : `בערך ${a} ליום, ל־${d} הימים הקרובים`,
  overBy: 'ההוצאות, החיובים שעוד יירדו ויעד החיסכון גבוהים יחד מההכנסה החודש.',
  addIncomeFirst: 'אחרי שתוסיפו הכנסה, יופיע כאן כמה אפשר להוציא.', addIncome: 'הוספת הכנסה',
  spent: 'יצא', toPay: 'עוד יירד', toSave: 'שמור לחיסכון', free: 'פנוי', monthIncome: (a) => `מתוך הכנסה של ${a}`,
  yearTitle: (y) => `${y} עד עכשיו`, yearPlain: (y) => `${y}`, savingsRate: (p) => `${p} מההכנסה`,
  byYearEnd: 'עד סוף דצמבר', projectedSaved: 'חיסכון צפוי', projectionNote: (a) => `כולל את הסכומים הקבועים והמתוכננים, ועוד ${a} בחודש להוצאות שוטפות, כמו שאתם מוציאים בדרך כלל.`,
  projectionNoHistory: 'כולל בינתיים רק סכומים קבועים ומתוכננים. אחרי חודש מלא של רישום ייכללו גם ההוצאות השוטפות.',
  monthByMonth: 'חודש אחרי חודש', expected: 'עוד צפוי', whereItGoes: (m) => `לאן הלך הכסף ב${m}`,
  ofBudget: (a) => `מתוך ${a}`, overBudget: (a) => `חריגה של ${a}`, usually: (a) => `בדרך כלל ${a}`, noSpending: 'עוד אין הוצאות בחודש הזה.',
  whoPaid: 'מי שילם', comingUp: 'בקרוב', seeAll: 'לכל הרשימה', nothingAhead: 'אין שום דבר מתוכנן ל־30 הימים הקרובים.', waysToSave: 'איפה אפשר לחסוך',
  tipOver: (c, a) => `${c}: חריגה של ${a} מהתקציב החודש, כולל חיובים שעוד יירדו.`,
  tipPace: (c, a) => `${c}: בקצב הזה החודש ייגמר בחריגה של ${a} מהתקציב.`,
  tipUsual: (c, a) => `${c}: החודש הוצאתם ${a} יותר מהרגיל.`,
  tipBig: (a, n, d, p) => n === 1 ? `הוצאה חד־פעמית של ${a} צפויה עד ${d}. אם תשימו בצד ${p} בחודש, היא מכוסה.` : `${n} הוצאות חד־פעמיות בסך ${a} צפויות עד ${d}. אם תשימו בצד ${p} בחודש, הן מכוסות.`,
  tipGoals: (n, s) => `היעדים דורשים ${n} בחודש, ובפועל נחסכים ${s}. אפשר לדחות תאריך או לקצץ בקטגוריה כדי לסגור את הפער.`,
  tipSubs: (n, a) => `${n} המנויים שלכם עולים ${a} בשנה. יש אחד שכבר לא בשימוש?`,
  tipTrim: (c, a) => `${c}: הוצאה נמוכה ב־20% תחסוך לכם בערך ${a} בשנה.`,
  tipStreak: (n) => n === 2 ? 'חודשיים ברצף הוצאתם פחות ממה שהכנסתם. כל הכבוד לשניכם.' : `${n} חודשים ברצף הוצאתם פחות ממה שהכנסתם. כל הכבוד לשניכם.`,
  noTips: 'הטיפים יופיעו כאן אחרי שיהיו כמה הוצאות ותקציבים.',
  addExpense: 'הוספת הוצאה', addIncomeTitle: 'הוספת הכנסה', editExpense: 'עריכת הוצאה', editIncome: 'עריכת הכנסה', amount: 'סכום', totalAmount: 'מחיר כולל', category: 'קטגוריה', date: 'תאריך', firstDate: 'תשלום ראשון',
  note: 'הערה', name: 'שם', notePlaceholder: 'על מה זה היה?', paidBy: 'מי שילם', receivedBy: 'מי קיבל', repeats: 'חוזר',
  once: 'פעם אחת', monthly: 'כל חודש', every2: 'כל חודשיים', every3: 'כל 3 חודשים', every6: 'כל חצי שנה', yearly: 'כל שנה', installments: 'תשלומים',
  payments: 'מספר תשלומים', installmentPlan: (n, a) => `${n} תשלומים חודשיים של ${a}`,
  futureHint: 'התאריך עוד לא הגיע, אז זה יחכה בלשונית ״צפוי״ עד שתסמנו ששולם.',
  backfillHint: 'מועדים שכבר עברו יתווספו לתנועות.',
  recurringEditHint: 'השינוי יחול מהתשלום הבא. מה שכבר נרשם לא ישתנה.',
  needAmount: 'צריך סכום גדול מאפס.', needCategory: 'צריך לבחור קטגוריה.', needName: 'צריך שם, כדי ששניכם תזהו את זה.', needPayments: 'צריך בין 2 ל־120 תשלומים.', needDate: 'צריך לבחור תאריך.',
  search: 'חיפוש בהערות', allCategories: 'כל הקטגוריות', exportCsv: 'הורדה לאקסל', nothingFound: 'לא נמצאו תנועות מתאימות.', emptyMonth: 'לא נרשם כלום בחודש הזה.', recurringTag: 'קבוע',
  dueNow: 'זה כבר קרה?', markPaid: 'כן, שולם', markReceived: 'כן, התקבל', nextMonths: '12 החודשים הבאים', planExpense: 'תכנון הוצאה', emptyAhead: 'חופשה, טסט לרכב או קנייה גדולה: מוסיפים עם תאריך עתידי, והם נכנסים לתוכנית.',
  recurringTitle: 'קבועים', perMonthTotal: (a) => `${a} בחודש בממוצע`, nextOn: (d) => `הבא ב־${d}`, paymentOf: (n, t) => `תשלום ${n} מתוך ${t}`, stop: 'הפסקה', stopSure: 'ללחוץ שוב להפסקה', noRecurring: 'משכורות, שכירות, חשבונות ומנויים: מוסיפים פעם אחת, והם חוזרים לבד.',
  net: 'נטו',
  newGoal: 'יעד חדש', editGoal: 'עריכת יעד', goalName: 'למה אתם חוסכים?', goalPlaceholder: 'קרן חירום', target: 'סכום היעד', by: 'עד מתי (לא חובה)', putIn: 'הפקדה', takeOut: 'משיכה',
  goalOf: (a) => `מתוך ${a}`, needPerMonth: (a, d) => `${a} בחודש, ותגיעו ליעד עד ${d}.`, goalEta: (d) => `בקצב הנוכחי תגיעו ליעד ב${d}.`, goalDone: 'הגעתם ליעד!', goalLate: (d) => `התאריך שקבעתם, ${d}, כבר עבר.`, goalStart: 'אחרי ההפקדה הראשונה יופיע כאן מתי תגיעו ליעד.',
  emptyGoals: 'בחרו משהו לחסוך אליו. קרן חירום לשלושה חודשי הוצאות היא יעד ראשון טוב.', emergencySize: (a) => `לפי הנתונים שלכם, זה בערך ${a}.`,
  notEnoughInGoal: (a) => `ביעד הזה יש רק ${a}.`, goalsNote: 'היעדים מראים איך החיסכון מתחלק. הפקדה נספרת כהוצאה, ומשיכה נספרת כהכנסה.', lastDeposits: 'אחרונות', totalSaved: 'בכל היעדים',
  plan: 'תוכנית חודשית', savingsTarget: 'כמה תרצו לחסוך בכל חודש?', savingsTargetHint: 'הסכום יורד מ״פנוי להוצאה״ לפני כל דבר אחר.',
  people: 'מי במשק הבית', you: 'זה אני', inviteTitle: 'הזמנת בן או בת הזוג', inviteText: 'שלחו את הקישור. הוא עובד פעם אחת ובתוקף ל־7 ימים.', makeInvite: 'יצירת קישור הזמנה', copyLink: 'העתקת הקישור', copied: 'הועתק', shareLink: 'שיתוף', orCode: 'או להקליד את הקוד:',
  budgets: 'קטגוריות ותקציבים', budget: 'תקציב חודשי', noBudget: 'בלי תקציב', newCategory: 'קטגוריה חדשה', icon: 'סמל', hide: 'הסתרה', unhide: 'להציג שוב', hidden: 'מוסתרות', preferences: 'העדפות', language: 'שפה', currency: 'מטבע', currencyHint: 'משנה רק את הסימן. הסכומים לא מומרים.',
  errOffline: 'אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.', errConflict: 'הפריט השתנה במכשיר אחר בזמן שהיה פתוח אצלך. עכשיו מוצגת הגרסה העדכנית, ואפשר לבצע את השינוי שוב.',
  errGeneric: 'זה לא עבד. אפשר לנסות שוב.', errLogin: 'האימייל או הסיסמה לא נכונים.', errExists: 'כבר יש חשבון עם האימייל הזה. אפשר להיכנס איתו.', errWeak: 'צריך סיסמה של 8 תווים לפחות.', errNotConfirmed: 'קודם צריך לאשר את האימייל בקישור ששלחנו.', errRate: 'יותר מדי ניסיונות. כדאי לחכות כמה דקות ולנסות שוב.', errEmailSend: 'לא הצלחנו לשלוח את אימייל האישור.', errEmailInvalid: 'כדאי לבדוק את כתובת האימייל.',
  bad_code: 'הקוד שגוי, כבר נוצל או פג תוקף. בקשו קוד חדש.', household_not_empty: 'כבר יש לך משק בית עם נתונים, ולכן אי אפשר להצטרף לאחר.', already_in_household: 'כבר הצטרפת למשק הבית הזה.',
  reload: 'לנסות שוב', live: 'מסונכרן', reconnecting: 'מתחבר מחדש…',
  cat: { housing: 'דיור', bills: 'חשבונות הבית', groceries: 'סופר', eating_out: 'אוכל בחוץ', transport: 'רכב ותחבורה', health: 'בריאות', kids: 'ילדים', insurance: 'ביטוחים', communication: 'סלולר ואינטרנט', subscriptions: 'מנויים', clothing: 'ביגוד', fun: 'בילויים', travel: 'חופשות', gifts: 'מתנות ואירועים', personal: 'טיפוח', other_expense: 'אחר', salary: 'משכורת', bonus: 'בונוס', benefits: 'קצבאות', other_income: 'הכנסה אחרת' },
}

export const strings: Record<Lang, Strings> = { he, en }
const locale: Record<Lang, string> = { he: 'he-IL', en: 'en-GB' }

export function formatters(lang: Lang, currency: string) {
  const l = locale[lang]
  const whole = new Intl.NumberFormat(l, { style: 'currency', currency, maximumFractionDigits: 0 })
  const exact = new Intl.NumberFormat(l, { style: 'currency', currency })
  const signed = new Intl.NumberFormat(l, { style: 'currency', currency, signDisplay: 'exceptZero', minimumFractionDigits: 0 })
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
  const date = (o: Intl.DateTimeFormatOptions) => {
    const f = new Intl.DateTimeFormat(l, { ...o, timeZone: 'UTC' })
    return (d: string) => f.format(new Date(`${d.length === 7 ? `${d}-01` : d}T00:00:00Z`))
  }
  // Isolated in the language's own direction, so an amount reads the same wherever it sits in a sentence.
  const wrap = (s: string) => `${lang === 'he' ? '\u2067' : '\u2066'}${s}\u2069`
  return {
    /** Rounded, for totals. */
    money: (n: number) => wrap(whole.format(Math.round(n) || 0)),
    /** Shows agorot when there are any, for single entries. */
    exact: (n: number) => wrap(Number.isInteger(n) ? whole.format(n) : exact.format(n)),
    /** With a plus or minus sign, for money in and out. */
    signed: (n: number) => wrap(signed.format(n)),
    compact: (n: number) => compact.format(n),
    percent: (n: number) => `\u2066${Math.round(n * 100)}%\u2069`,
    month: date({ month: 'long' }), monthYear: date({ month: 'long', year: 'numeric' }), monthShort: date({ month: 'short' }),
    monthNarrow: (m: string) => (lang === 'he' ? String(Number(m.slice(5, 7))) : date({ month: 'narrow' })(m)),
    day: date({ day: 'numeric', month: 'short' }), dayLong: date({ weekday: 'long', day: 'numeric', month: 'long' }), dayYear: date({ day: 'numeric', month: 'short', year: 'numeric' }),
  }
}
export type Fmt = ReturnType<typeof formatters>
