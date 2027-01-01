/**
 * Every user-facing string in the app. Keeping them here makes wording changes
 * (or a second language later) a one-file edit.
 */
import type { BookKind, CalloutVariant, CourseKind } from '@/catalog/types';
import type { BackdropId } from '@/features/backdrop/photos';
import type { EditErrorKind } from '@/features/editing/api';
import type { ExamKind, ExamUse } from '@/features/quiz/kinds';
import { faDigits, faNumber } from '@/lib/format';
import type { BackdropMode } from '@/settings/store';

export const t = {
  appName: 'Botany',

  intro: {
    /** Under the app name on the launch animation. */
    tagline: 'کاشت، داشت، برداشت',
    skip: 'رد شدن',
  },

  tabs: {
    today: 'امروز',
    library: 'درس‌ها',
    exams: 'آزمون',
    progress: 'پیشرفت',
  },

  common: {
    /** Short mark for content from the professor's lecture notes. */
    lecture: 'جزوه',
    all: 'همهٔ درس‌ها',
    cancel: 'انصراف',
    close: 'بستن',
    back: 'بازگشت',
    next: 'بعدی',
    previous: 'قبلی',
    done: 'تمام',
    continue: 'ادامه',
    delete: 'حذف',
    less: 'کمتر',
    more: 'بیشتر',
    start: 'شروع',
    retry: 'تلاش دوباره',
    search: 'جست‌وجو',
    /** List separator. Not '·', which reads like the Persian zero (۰) in Vazirmatn. */
    sep: '، ',
    chapter: 'فصل',
    chapters: (n: number) => `${faDigits(n)} فصل`,
    cards: (n: number) => `${faDigits(n)} کارت`,
    questions: (n: number) => `${faDigits(n)} سوال`,
    minutes: (n: number) => `${faDigits(n)} دقیقه`,
    days: (n: number) => `${faDigits(n)} روز`,
    of: (a: number, n: number) => `${faDigits(a)} از ${faDigits(n)}`,
    notFound: 'پیدا نشد',
    notFoundMessage: 'این مورد در محتوای فعلی وجود ندارد. شاید محتوا تغییر کرده باشد.',
  },

  courseKind: { course: 'درس', book: 'کتاب' } satisfies Record<CourseKind, string>,

  callout: {
    note: 'نکته',
    tip: 'ترفند',
    warning: 'هشدار',
    important: 'مهم',
    definition: 'تعریف',
    example: 'مثال',
    lecture: 'از جزوهٔ استاد',
  } satisfies Record<CalloutVariant, string>,

  today: {
    title: 'امروز',
    /** The day's sheet: «برگ» is both a leaf and a page. */
    leaf: 'برگِ امروز',
    step: (i: number, n: number) => `قدم ${faDigits(i)} از ${faDigits(n)}`,
    examIn: (days: number) => (days > 1 ? `${faDigits(days)} روز تا امتحان` : days === 1 ? 'فردا امتحان است' : 'امروز امتحان است'),
    examOf: (days: number, course: string) =>
      days > 1 ? `${faDigits(days)} روز تا امتحان ${course}` : days === 1 ? `فردا امتحان ${course} است` : `امروز امتحان ${course} است`,
    setExamDate: 'گذاشتن تاریخ امتحان',
    reviewNow: (n: number) => `مرور ${faDigits(n)} کارت`,
    about: (minutes: number) => `حدود ${faDigits(minutes)} دقیقه`,
    openChapter: 'خواندن این فصل',
    doneTitle: 'برگِ امروز سبز شد',
    doneReviewed: (n: number) => `امروز ${faDigits(n)} کارت مرور کردی.`,
    doneRead: (n: number) => (n === 1 ? 'یک فصل هم خواندی.' : `${faDigits(n)} فصل هم خواندی.`),
    doneTomorrow: 'فردا برگ تازه‌ای منتظرت است.',
    nothingToday: 'برای امروز کاری نمانده است.',
    /** The rows of the day's list. */
    plan: {
      review: 'مرور کارت‌های امروز',
      reviewLeft: (n: number) => `${faDigits(n)} کارت مانده`,
      reviewDone: (n: number) => `${faDigits(n)} کارت مرور شد`,
      reviewIdle: 'امروز مروری نداری',
      reviewIdleHint: 'کارت‌های هر فصل بعد از خواندنش به مرور می‌آیند.',
      read: 'خواندن یک فصل تازه',
      readDone: (n: number) => (n === 1 ? 'یک فصل خواندی' : `${faDigits(n)} فصل خواندی`),
      extra: 'اگر وقت داری',
    },
    /** The days ahead: how many cards each of the next seven brings. */
    ahead: {
      title: 'هفتهٔ پیشِ رو',
      range: (from: string, to: string) => `از ${from} تا ${to}`,
      today: 'امروز',
      tomorrow: 'فردا',
      /** After midnight, before the day's cards have come. */
      laterToday: (hour: number) => `امروز، از ساعت ${faDigits(hour)}`,
      reviews: (n: number) => `${faDigits(n)} مرور`,
      fresh: (n: number) => `${faDigits(n)} کارت جدید`,
      free: 'این روز مروری نداری',
      exam: 'روز امتحان',
      finalReview: 'مرور پایانی',
      hint: 'با وضع همین حالا؛ مرور و خواندنِ امروز به این روزها اضافه می‌کند.',
      empty: 'هنوز برای هفت روز آینده مروری نیست. کارت‌های هر فصل بعد از خواندنش به مرور می‌آیند.',
    },
    reviewTitle: 'مرور امروز',
    /** Under the big number on the review card: everything that waits today, reviews and new cards together. */
    waitingLabel: 'کارت برای امروز',
    waitingDue: (n: number) => `${faDigits(n)} مرور`,
    newAvailable: (n: number) => `${faDigits(n)} کارت جدید`,
    /** Under the percentage in the middle of the sun dial. */
    dialCaption: 'از امروز',
    caughtUpTitle: 'مرور امروز تمام شد',
    allCaughtUp: 'همهٔ مرورهای امروز انجام شده است.',
    caughtUpMessage: (n: number) => `امروز ${faDigits(n)} کارت مرور کردی و همه‌چیز به‌روز است.`,
    noCardsYet: 'هنوز فلش‌کارتی اضافه نشده است.',
    startReview: 'شروع مرور',
    continueReview: 'ادامهٔ مرور',
    freePractice: 'مرور آزاد',
    courses: 'درس‌های من',
    upToDate: 'به‌روز',
    /** The chapter to read next, by how it was reached. */
    reading: { continue: 'ادامهٔ مطالعه', next: 'فصل بعدی', start: 'شروع مطالعه' },
    week: 'این هفته',
    streakDays: (n: number) => `${faDigits(n)} روز پیاپی`,
    streakNone: 'امروز را شروع کن',
    weekSummary: (days: number) => `${faDigits(days)} روز مطالعه در این هفته`,
    weekEmpty: 'این هفته هنوز چیزی نخوانده‌ای',
    field: 'مزرعهٔ مطالعه',
    fieldHint: 'هر خانه یک روز است؛ هرچه سبزتر، مرور بیشتر.',
    fieldSummary: (days: number, weeks: number) => `${faDigits(days)} روز مطالعه در ${faDigits(weeks)} هفتهٔ اخیر`,
    fieldEmpty: 'با اولین مرور، اولین خانهٔ مزرعه‌ات سبز می‌شود.',
    less: 'کم',
    more: 'زیاد',
    /** First letters of the days of the week, Saturday first. */
    weekdays: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'],
    unfinishedExam: 'نیمه‌تمام',
    resume: 'ادامه',
    noContent: 'هنوز درسی اضافه نکرده‌ای',
    noContentMessage: 'از فهرست درس‌ها، درسی را که می‌خواهی بخوانی اضافه کن.',
    chooseCourses: 'انتخاب درس',
  },

  /** The progress tab, and each course's own progress page: everything that looks back. */
  progress: {
    title: 'پیشرفت',
    streak: 'روز پیاپی',
    reviewedToday: 'مرور امروز',
    accuracy: 'پاسخ درست امروز',
    courses: 'پیشرفت هر درس',
    ofCourse: (course: string) => `پیشرفت ${course}`,
    /** The lines of a course: always these, in this order. */
    reading: 'خواندن',
    cards: 'کارت‌ها',
    questions: { test: 'سوال‌های تستی', written: 'سوال‌های تشریحی' } satisfies Record<Exclude<ExamKind, 'mixed'>, string>,
    grades: 'میانگین آزمون‌ها',
    read: (read: number, total: number) => `${faDigits(read)} از ${faDigits(total)} فصل`,
    learned: (grown: number, total: number) => `${faDigits(grown)} از ${faDigits(total)} آموخته`,
    known: (known: number, total: number) => `${faDigits(known)} از ${faDigits(total)} بلدی`,
    noGrade: 'هنوز آزمونی نداده‌ای',
    /** The two kinds of exam side by side: their numbers are never added together. */
    byKind: 'تستی و تشریحی، جدا از هم',
    byOneKind: 'نتیجهٔ آزمون‌ها',
    average: 'میانگین',
    noKind: { test: 'هنوز سوال تستی جواب نداده‌ای.', written: 'هنوز سوال تشریحی جواب نداده‌ای.' } satisfies Record<Exclude<ExamKind, 'mixed'>, string>,
    answered: (n: number) => `${faDigits(n)} سوال جواب داده‌ای`,
    full: (n: number) => `${faDigits(n)} تا کامل درست`,
    /** A day of the study field, under its date. */
    dayReviews: (n: number) => `${faDigits(n)} کارت مرور شد`,
    dayStudied: 'مطالعه یا آزمون',
    dayEmpty: 'مطالعه‌ای ثبت نشده',
  },

  library: {
    title: 'درس‌ها',
    searchHint: 'بپرس یا جست‌وجو کن',
    manageCourses: 'افزودن یا برداشتن درس',
    manageCoursesHint: 'درس تازه‌ای اضافه کن، یا درسی را بردار.',
    overview: (courses: number, chapters: number, cards: number) =>
      `${faDigits(courses)} درس، ${faDigits(chapters)} فصل، ${faDigits(cards)} کارت`,
    read: 'خوانده‌شده',
    chaptersRead: (read: number, total: number) => `${faDigits(read)} از ${faDigits(total)} فصل خوانده شده`,
    due: (n: number) => `${faDigits(n)} مرور`,
    practiceCourse: 'مرور آزاد',
    partsHeader: 'بخش‌ها',
    partNumber: (n: number, total: number) => `بخش ${faDigits(n)} از ${faDigits(total)}`,
    about: 'دربارهٔ درس',
    source: 'منبع',
    nextUp: 'بعدی',
    stats: { chapters: 'فصل', cards: 'کارت', questions: 'سوال', read: 'خوانده‌شده' },
  },

  /** A course's page: its volumes on a shelf. */
  shelf: {
    sources: (n: number) => `${faDigits(n)} جلد`,
    hint: 'روی هر جلد کلیک کن تا باز شود.',
    read: (read: number, total: number) => `${faDigits(read)} از ${faDigits(total)} فصل`,
    kind: { jozve: 'جزوه', book: 'کتاب', glossary: 'واژه‌نامه' } satisfies Record<BookKind, string>,
    waiting: (n: number) => `${faDigits(n)} کارت برای امروز`,
    openHint: 'باز کردن این جلد',
  },

  /** What can be done in a course: the same lines, in the same order, on every course's page. */
  courseMenu: {
    title: 'در این درس',
    review: 'مرور کارت‌ها',
    reviewWaiting: (n: number) => `${faDigits(n)} کارت برای امروز`,
    reviewDone: 'کارت‌های امروز تمام شده است',
    reviewLocked: 'کارت‌های هر فصل بعد از خواندنش به مرور می‌آیند',
    exams: 'آزمون و تمرین',
    progress: 'پیشرفت این درس',
    progressHint: 'خوانده‌ها، یادگیری و نمره‌ها',
  },

  /** An opened volume: its own study and its contents. */
  book: {
    contents: 'فهرست',
    mainSource: 'منبع اصلی امتحان',
    /** The two ways to review the professor's notes. */
    flavours: { full: 'جامع', core: 'فقط جزوه' },
    flavourHint: {
      full: 'نکته‌های جزوه، همراه با کارت‌های کمکی از کتاب‌ها.',
      core: 'فقط نکته‌های خودِ جزوه، بدون کارت‌های کمکی.',
    },
    review: (n: number) => `مرور ${faDigits(n)} کارت`,
    upToDate: 'کارت‌های امروزِ این جلد تمام شده است.',
    afterReading: (n: number) => `${faDigits(n)} کارت دارد؛ کارت‌های هر فصل بعد از خواندنش به مرور می‌آیند.`,
    questions: 'سوال‌های این جلد',
    allRead: 'همهٔ فصل‌های این جلد را خوانده‌ای.',
  },

  /**
   * The words for exams, the same on every page. «امتحان» is only ever the real one at the
   * university; what the app gives is «آزمون» or «تمرین».
   */
  kinds: {
    name: { test: 'تستی', written: 'تشریحی', mixed: 'تستی و تشریحی' } satisfies Record<ExamKind, string>,
    how: {
      test: 'گزینهٔ درست را انتخاب می‌کنی و خود سایت می‌گوید درست بود یا نه.',
      written: 'جواب را روی کاغذ می‌نویسی، بعد کلید را باز می‌کنی و نکته‌هایی را که نوشته‌ای تیک می‌زنی.',
    } satisfies Record<Exclude<ExamKind, 'mixed'>, string>,
    marks: {
      test: 'هر جواب درست نمرهٔ کامل دارد و جواب غلط نمرهٔ منفی ندارد.',
      written: 'نمرهٔ هر سوال به اندازهٔ نکته‌هایی است که تیک می‌زنی: ۳ نکته از ۴ نکته یعنی سه‌چهارم نمره.',
    } satisfies Record<Exclude<ExamKind, 'mixed'>, string>,
    difference: 'تستی و تشریحی چه فرقی دارند؟',
  },

  /** What an exam was taken for. */
  uses: {
    mock: 'آزمون آزمایشی',
    practice: 'تمرین',
    custom: 'آزمون دلخواه',
    retry: 'تکرار اشتباه‌ها',
  } satisfies Record<ExamUse, string>,

  /** A course's page of exams. */
  courseExams: {
    title: (course: string) => `آزمون‌های ${course}`,
    mockHint: 'مثل امتحان واقعی: با زمان، و نمره در پایان.',
    mockPlan: (questions: number, minutes: number) => `${faDigits(questions)} سوال، ${faDigits(minutes)} دقیقه، نمره از ۲۰`,
    mockStart: 'شروع آزمون آزمایشی',
    mockResume: 'ادامهٔ آزمون آزمایشی',
    reach: { read: 'فصل‌های خوانده‌شده', all: 'همهٔ فصل‌ها' },
    confirmTitle: 'آزمون آزمایشی',
    confirm: {
      test: (questions: number, minutes: number) =>
        `${faDigits(questions)} سوال تستی، ${faDigits(minutes)} دقیقه. جواب‌های درست و نمره در پایان نشان داده می‌شود.`,
      written: (questions: number, minutes: number) =>
        `${faDigits(questions)} سوال تشریحی، ${faDigits(minutes)} دقیقه. جواب هر سوال را روی کاغذ بنویس، بعد کلید را باز کن و نکته‌هایی را که نوشته بودی تیک بزن. نمره در پایان می‌آید.`,
    },
    go: 'شروع',
    practice: 'تمرین سوال‌ها',
    practiceHint: 'بدون زمان؛ جواب را بعد از هر سوال می‌بینی.',
    custom: 'آزمون دلخواه',
    customHint: 'فصل‌ها، تعداد سوال و زمان را خودت انتخاب کن.',
    standing: 'وضعیت سوال‌ها',
    results: 'نتیجه‌ها',
    noResults: 'هنوز نتیجه‌ای نیست',
    noResultsHint: 'نتیجهٔ هر آزمون و تمرین این درس اینجا می‌ماند.',
    nothing: 'این درس هنوز سوالی ندارد',
    nothingHint: 'وقتی برای این درس سوال منتشر شود، اینجا می‌آید.',
    showAll: (n: number) => `نمایش همه (${faDigits(n)})`,
  },

  /** How questions went the last time they were asked. */
  mastery: {
    known: 'بلدی',
    weak: 'نیاز به تمرین',
    unseen: 'ندیده‌ای',
    line: (known: number, total: number) => `${faDigits(known)} از ${faDigits(total)} سوال را بلدی`,
    explain: '«بلدی» یعنی آخرین بار که این سوال را جواب دادی، کامل درست بود.',
  },

  /** The grades of a course's or a kind's exams. */
  grades: {
    average: 'میانگین',
    averageNote: (n: number) => (n === 1 ? 'از ۱ آزمون' : `از ${faDigits(n)} آزمون آخر`),
    last: 'آخرین نمره',
    best: 'بهترین نمره',
    rule: 'میانگین فقط از آزمون‌هاست؛ تمرین‌ها نمره ندارند.',
    chart: 'نمرهٔ آزمون‌های اخیر',
  },

  /** A course's questions, to practise or to read. */
  practice: {
    title: (course: string) => `تمرین ${course}`,
    past: 'از امتحان ترم‌های قبل',
    pastHint: 'این سوال‌ها را خود استاد از امتحان‌های قبلی فرستاده است.',
    groups: 'سوال‌ها',
    /** They must never pass for real exam questions. */
    likelyNote: 'سوال‌ها از روی جزوه و به سبک سوال‌های استاد نوشته شده‌اند؛ سوال واقعی امتحان نیستند.',
    nature: { all: 'همه', problem: 'مسئله', explain: 'توضیحی' },
    natureLabel: 'نوع سوال',
    /** A nature with how many questions of it there are: «مسئله (۲۱۶)». */
    natureCount: (nature: string, n: number) => `${nature} (${faDigits(n)})`,
    priorityOnly: 'فقط سوال‌های مهم‌تر',
    priorityHint: 'اگر وقت کم داری، از این‌ها شروع کن.',
    priority: 'مهم‌تر',
    pastMark: 'ترم قبل',
    start: (n: number) => `تمرین ${faDigits(n)} سوال`,
    startAll: (n: number) => `همهٔ ${faDigits(n)} سوال`,
    startHint: 'اول سوال‌هایی می‌آید که هنوز جواب نداده‌ای.',
    examTitle: (subject: string) => `تمرین: ${subject}`,
    /** How many questions, and how many of them to practise first; one number when they are all such. */
    groupMeta: (questions: number, priority: number) => {
      if (priority === 0) return `${faDigits(questions)} سوال`;
      return priority === questions ? `${faDigits(questions)} سوال مهم‌تر` : `${faDigits(questions)} سوال، ${faDigits(priority)} تا مهم‌تر`;
    },
    /** Over the list of a source's parts, or of its chapters. */
    parts: 'بخش‌ها',
    none: 'با این انتخاب سوالی نیست.',
    /** How a question went the last time it was asked; read aloud for its mark. */
    standing: { new: 'جواب‌نداده', correct: 'کامل', partial: 'ناقص', wrong: 'نادرست', skipped: 'بی‌پاسخ' },
    lastTime: 'آخرین بار',
    solveFirst: 'اول خودت روی کاغذ جواب بده، بعد جواب را باز کن.',
    pickFirst: 'یک گزینه را انتخاب کن تا جواب را ببینی.',
    notCounted: 'این صفحه برای خواندن سوال‌هاست و نتیجه‌اش ثبت نمی‌شود.',
    showSolution: 'نمایش حل کامل',
    showAnswer: 'نمایش جواب کامل',
    solution: 'حل کامل',
    answer: 'جواب کامل',
    points: 'نکته‌هایی که نمره دارند',
    lesson: 'درس‌نامهٔ این سوال',
    ofChapter: 'سوال‌های فصل',
    questionState: (i: number, standing: string) => `سوال ${faDigits(i)}، ${standing}`,
    nextGroup: 'بخش بعدی',
    previousGroup: 'بخش قبلی',
  },

  /** How far a set of cards has grown. */
  growth: {
    title: 'وضعیت کارت‌ها',
    seed: 'جدید',
    sprout: 'در حال یادگیری',
    grown: 'آموخته',
  },

  /** How much of a set of cards would be remembered now, from the review history. */
  recall: {
    recall: 'یادآوری',
    recallHint: 'میانگینِ کارت‌های دیده‌شده',
    readiness: 'آمادگی',
    readinessHint: 'از همهٔ کارت‌ها',
    explain: 'احتمال اینکه همین الان جواب کارت‌ها را به یاد بیاوری، از روی سابقهٔ مرورت.',
    chapterMeta: (percent: string) => `یادآوری ${percent}`,
  },

  chapter: {
    flashcards: 'فلش‌کارت',
    reviewCards: (n: number) => `مرور ${faDigits(n)} کارت این فصل`,
    practiceCards: 'مرور آزاد کارت‌ها',
    questions: 'سوال‌های فصل',
    readingTime: (n: number) => `${faDigits(n)} دقیقه مطالعه`,
    markRead: 'این فصل را خواندم',
    markedRead: 'خوانده شد',
    cardsAwaitRead: (n: number) => `${faDigits(n)} کارت تازهٔ این فصل بعد از زدن «این فصل را خواندم» وارد مرور می‌شود.`,
    noSummary: 'برای این فصل هنوز خلاصه‌ای نوشته نشده.',
    nextChapter: 'فصل بعد',
    lastChapter: 'این آخرین فصل این درس بود.',
    previousChapter: 'فصل قبل',
    textSize: 'اندازهٔ متن',
    contents: 'در این فصل',
    contentsAndSize: 'فهرست فصل و اندازهٔ متن',
    readingProgress: 'چقدر از فصل خوانده شده',
  },

  review: {
    title: 'مرور',
    cram: 'مرور آزاد',
    practiceHint: 'مرور آزاد است؛ برنامهٔ مرورت تغییر نمی‌کند.',
    /** The two answers of free practice, where only "did I know it" matters. */
    practiceRatings: { forgot: 'بلد نبودم', knew: 'بلد بودم' },
    practiceFinishedTitle: 'مرور آزاد تمام شد',
    practiceFinishedMessage: (n: number) => `${faDigits(n)} کارت مرور کردی.`,
    showAnswer: 'نمایش جواب',
    question: 'پرسش',
    answer: 'پاسخ',
    tapToReveal: 'اول خودت جواب بده، بعد پاسخ را ببین',
    howWell: 'چقدر درست گفتی؟',
    ratings: { 1: 'یادم نبود', 2: 'سخت', 3: 'یادم بود', 4: 'آسان' } as Record<1 | 2 | 3 | 4, string>,
    progress: (i: number, n: number) => `${faDigits(i)} از ${faDigits(n)}`,
    nothingDue: 'فعلاً کارتی برای مرور نیست',
    nothingDueMessage: (when: string | null) =>
      `${when ? `مرور بعدی: ${when}. ` : ''}هر کارت از ساعت ۸ صبحِ روزِ مرورش آماده می‌شود. اگر الان هم می‌خواهی، مرور آزاد برنامهٔ مرورت را تغییر نمی‌دهد.`,
    reviewAll: 'مرور آزاد همهٔ کارت‌ها',
    sameSession: 'همین جلسه',
    tomorrow: 'فردا',
    inTime: (span: string) => `${span} دیگر`,
    tomorrowAt: (time: string) => `فردا، ساعت ${time}`,
    inDaysAt: (days: number, time: string) => `${faDigits(days)} روز دیگر، ساعت ${time}`,
    noCards: 'این بخش هنوز فلش‌کارتی ندارد.',
    finishedTitle: 'آفرین! مرور تمام شد',
    finishedMessage: (n: number) => `${faDigits(n)} کارت مرور کردی.`,
    sessionResult: 'نتیجهٔ این جلسه',
    remaining: (n: number) => `${faDigits(n)} کارت مانده`,
    newBadge: 'جدید',
    learningBadge: 'در حال یادگیری',
    /** Looking back at the cards already answered in this session. */
    previous: 'کارت قبلی',
    peekPlace: (i: number, n: number) => `کارت ${faDigits(i)} از ${faDigits(n)} کارتِ دیده‌شده`,
    peekHint: 'فقط برای دیدن است؛ جوابی که دادی عوض نمی‌شود.',
    yourAnswer: (label: string) => `جواب تو: ${label}`,
    backToCurrent: 'برگشت به کارت فعلی',
    backToResult: 'برگشت به نتیجه',
    older: 'قبلی',
    newer: 'بعدی',
    seeSession: 'دیدن کارت‌های این جلسه',
    /** From a card to the place in its chapter that it comes from. */
    openLesson: 'دیدن در درس‌نامه',
    /** The drawer beside a review with the lesson in it. */
    fullLesson: 'صفحهٔ کامل فصل',
    leave: 'بستن مرور',
    notSaved: 'جواب این کارت ذخیره نشد؛ حافظهٔ مرورگر را بررسی کن.',
    keySpace: 'فاصله',
  },

  /** Editing a flashcard's question from the app (sync codes the panel lets edit). */
  editQuestion: {
    title: 'ویرایش پرسش',
    /** The pencil beside a flashcard's question. */
    edit: 'ویرایش پرسش این کارت',
    field: 'متن پرسش',
    hint: 'برای پررنگ کردن، واژه را میان دو ستاره بگذار: **واژه**. یک خط خالی، بند تازه می‌سازد.',
    pictures: 'تصویر این کارت سر جایش می‌ماند؛ فقط متن عوض می‌شود.',
    preview: 'پیش‌نمایش',
    publishNote: 'با ذخیره، پرسش در خود درس عوض و همان لحظه منتشر می‌شود؛ در پنل دیده می‌شود و دستگاه‌های دیگر با همگام‌سازی آن را می‌گیرند.',
    save: 'ذخیره و انتشار',
    saved: 'پرسش ذخیره و منتشر شد',
    discardTitle: 'ویرایش کنار گذاشته شود؟',
    discardMessage: 'تغییری که در پرسش داده‌ای ذخیره نشده است.',
    discardConfirm: 'کنار بگذار',
    keepEditing: 'ادامهٔ ویرایش',
    notEditable: 'این پرسش از داخل برنامه ویرایش نمی‌شود',
    notEditableMessage: 'تصویر یا قالب‌بندی این پرسش از آنچه این ویرایشگر می‌شناسد پیچیده‌تر است. آن را از پنل ویرایش کن.',
    /** Why the text cannot be saved as it is; `too_long` gets the limit. */
    textErrors: {
      empty: 'پرسش نمی‌تواند خالی باشد.',
      too_long: (max: number) => `پرسش حداکثر ${faDigits(max)} نویسه می‌تواند داشته باشد.`,
      image: 'تصویر را از اینجا نمی‌شود افزود؛ از پنل اضافه‌اش کن.',
      unsupported: 'اینجا فقط متن، پررنگ، کج و فهرست پذیرفته می‌شود. تیتر، جدول و مانند آن را از پنل اضافه کن.',
    },
    errors: {
      offline: 'به سرور نرسید. اینترنت را بررسی کن و دوباره ذخیره کن.',
      invalid_code: 'کد همگام‌سازی پذیرفته نشد. از صفحهٔ همگام‌سازی دوباره وصل شو.',
      not_editor: 'این کد اجازهٔ ویرایش درس را ندارد. اجازه را از پنل بگیر.',
      card_changed: 'این پرسش در این فاصله روی سرور عوض شده است. همگام‌سازی شروع شد؛ بعد از آن دوباره ویرایشش کن.',
      not_editable: 'این پرسش از داخل برنامه ویرایش نمی‌شود؛ آن را از پنل ویرایش کن.',
      not_found: 'این کارت هنوز منتشر نشده یا دیگر در درس نیست.',
      bad_text: 'سرور این متن را نپذیرفت.',
      server: 'سرور نتوانست پرسش را ذخیره کند. کمی بعد دوباره امتحان کن.',
    } satisfies Record<EditErrorKind, string>,
  },

  exams: {
    title: 'آزمون',
    courses: 'آزمون هر درس',
    latest: 'آخرین نتیجه‌ها',
    inProgress: 'نیمه‌تمام',
    answered: (a: number, n: number) => `${faDigits(a)} از ${faDigits(n)} سوال جواب داده شده`,
    /** How practice went. It says «درست», or it would read like a grade out of 20. */
    right: (n: number, total: number) => `${faDigits(n)} از ${faDigits(total)} درست`,
    deleteTitle: 'حذف از نتیجه‌ها',
    deleteLabel: (title: string) => `حذف ${title}`,
    deleteMessage: 'این نتیجه و پاسخ‌هایش حذف می‌شود.',
    /** An exam of more than one course, from an earlier version of the app. */
    manyCourses: (n: number) => `${faDigits(n)} درس`,
    /** An exam in a list: what it was, and about what. */
    nameOf: (use: string, subject: string) => `${use}: ${subject}`,
    titleFor: (scope: string) => `آزمون: ${scope}`,
    mixedTitle: (course: string, n: number) => `آزمون: ${course} (${faDigits(n)} فصل)`,
    retryTitle: (subject: string) => `تکرار اشتباه‌ها: ${subject}`,
  },

  builder: {
    title: 'آزمون دلخواه',
    scope: 'از کدام فصل‌ها؟',
    chaptersOf: (picked: number, total: number) => `${faDigits(picked)} از ${faDigits(total)} فصل`,
    selectAll: 'انتخاب همه',
    selectNone: 'پاک کردن',
    showChapters: 'نمایش فصل‌ها',
    hideChapters: 'بستن فصل‌ها',
    settings: 'چه جور آزمونی؟',
    fromCards: 'از روی فلش‌کارت‌ها هم بپرس',
    fromCardsHint: 'پرسش هر کارت، یک سوال تشریحی می‌شود.',
    count: 'تعداد سوال',
    available: (n: number) => `${faDigits(n)} سوال در دسترس`,
    timeLimit: 'زمان',
    noLimit: 'بدون محدودیت',
    feedback: 'نمایش جواب درست',
    feedbackImmediate: 'بعد از هر سوال',
    feedbackEnd: 'در پایان',
    focus: 'انتخاب سوال‌ها',
    focusRandom: 'تصادفی',
    focusWeak: 'نقاط ضعف',
    focusRandomHint: 'همهٔ سوال‌ها شانس برابر دارند.',
    focusWeakHint:
      'بیشتر از کارت‌هایی که احتمال فراموشی‌شان بیشتر است و سوال‌هایی که قبلاً اشتباه جواب داده‌ای؛ چیزهایی که هنوز ندیده‌ای کمتر می‌آیند.',
    readiness: (percent: string) => `آمادگی تخمینی: ${percent} از کارت‌های این فصل‌ها`,
    /** Above the start button: what the exam will be. */
    summary: (questions: number, chapters: number, time: string) =>
      `${faDigits(questions)} سوال از ${faDigits(chapters)} فصل، ${time}`,
    summaryNoLimit: 'بدون محدودیت زمان',
    start: 'شروع آزمون',
    nothingSelected: 'حداقل یک فصل انتخاب کن.',
    noQuestions: 'در فصل‌های انتخاب‌شده سوالی پیدا نشد.',
  },

  exam: {
    questionOf: (i: number, n: number) => `سوال ${faDigits(i)} از ${faDigits(n)}`,
    submit: 'ثبت جواب',
    finish: 'پایان آزمون',
    finishConfirmTitle: 'پایان آزمون؟',
    finishPractice: 'پایان تمرین',
    finishPracticeConfirmTitle: 'پایان تمرین؟',
    leavePracticeTitle: 'خروج از تمرین؟',
    finishConfirmMessage: (n: number) => `${faDigits(n)} سوال بی‌پاسخ مانده است.`,
    leaveTitle: 'خروج از آزمون؟',
    leaveMessage: 'پاسخ‌هایت ذخیره شده و بعداً می‌توانی ادامه بدهی.',
    leave: 'خروج',
    timeUp: 'وقت تمام شد',
    multiHint: 'ممکن است بیش از یک گزینه درست باشد.',
    rightOption: 'گزینهٔ درست',
    trueLabel: 'درست',
    falseLabel: 'نادرست',
    showModelAnswer: 'نمایش جواب نمونه',
    modelAnswer: 'جواب نمونه',
    selfGradePrompt: 'جوابت چطور بود؟',
    selfGrade: { correct: 'درست', partial: 'نسبتاً', wrong: 'نادرست' },
    explanation: 'توضیح',
    yourAnswer: 'جواب تو',
    generated: 'ساخته‌شده از فلش‌کارت',
    outcome: { correct: 'درست', partial: 'نیمه‌درست', wrong: 'نادرست', skipped: 'بی‌پاسخ' },
    // A written question with a mark key: the answer is written first, then marked point by point.
    showKey: 'نمایش کلید نمره',
    keyHint: 'اول جوابت را روی کاغذ بنویس، بعد کلید را باز کن.',
    markKey: 'کلید نمره',
    tickPrompt: 'هر نکته‌ای را که در جوابت بود تیک بزن.',
    pointsOf: (got: number, of: number) => `${faDigits(got)} از ${faDigits(of)} نکته`,
    missedPoint: 'جاافتاده',
    fullAnswer: 'پاسخ کامل',
    hideFullAnswer: 'بستن پاسخ کامل',
    submitMarks: 'ثبت نمره',
    /** A grade out of 20, as exams are marked: "۱۴٫۵ از ۲۰". */
    outOf20: (mark: number) => `${faNumber(mark, 2)} از ۲۰`,
    ofTwenty: 'از ۲۰',
    /** The list of the exam's questions, to go to any of them. */
    questions: 'سوال‌ها',
    questionState: (i: number, answered: boolean) => `سوال ${faDigits(i)}، ${answered ? 'جواب داده‌ای' : 'بی‌پاسخ'}`,
    timeLeft: 'زمان مانده',
  },

  result: {
    title: 'نتیجه',
    retryMistakes: 'تکرار اشتباه‌ها',
    backToExams: 'آزمون‌های این درس',
    review: 'مرور سوال‌ها',
    filterAll: (n: number) => `همه (${faDigits(n)})`,
    filterMistakes: (n: number) => `اشتباه‌ها (${faDigits(n)})`,
    perfect: 'عالی! همه را درست جواب دادی.',
    /** Under the number in the middle of practice's dial. */
    rightOf: (n: number) => `درست از ${faDigits(n)}`,
    how: 'این نمره از کجا آمد؟',
    worth: (questions: number, mark: number) => `${faDigits(questions)} سوال داشتی و هر سوال ${faNumber(mark, 2)} نمره داشت.`,
    sum: (mark: number) => `جمع نمرهٔ سوال‌ها ${faNumber(mark, 2)} از ۲۰ شد (به نزدیک‌ترین ۰٫۲۵ گرد می‌شود).`,
    noGrade: 'این تمرین بود: نمره ندارد و در میانگین آزمون‌ها حساب نمی‌شود. سوال‌هایی که اشتباه شد، در تمرین بعدی دوباره می‌آید.',
    byChapter: 'فصل‌ها، از ضعیف‌ترین',
  },

  /** How the app works, for someone who has just opened it: a short checklist on Today, and a page in settings. */
  guide: {
    title: 'راهنمای سایت',
    settingsHint: 'سایت چطور کار می‌کند، و هر چیز کجاست',
    start: 'از کجا شروع کنم؟',
    startHint: 'همین چند قدم، کل کار با سایت است.',
    dismiss: 'بستن راهنما',
    progress: (done: number, total: number) => `${faDigits(done)} از ${faDigits(total)} قدم انجام شده`,
    steps: {
      course: { title: 'درس اضافه کن', text: 'درس‌هایی را که این ترم داری انتخاب کن.', action: 'انتخاب درس' },
      read: { title: 'یک فصل بخوان', text: 'آخر فصل «این فصل را خواندم» را بزن تا کارت‌هایش به مرور بیاید.', action: 'خواندن' },
      review: { title: 'کارت‌ها را مرور کن', text: 'هر روز کارت‌هایی می‌آید که نزدیک است فراموششان کنی.', action: 'مرور' },
      exam: { title: 'خودت را بسنج', text: 'تمرین کن یا آزمون بده؛ نمره‌ات در «پیشرفت» می‌ماند.', action: 'آزمون' },
    },
    more: 'راهنمای کامل',
    how: 'کار با سایت در چهار قدم',
    where: 'هر چیز کجاست؟',
    places: {
      today: 'کار امروزت: چند کارت مرور کنی و کدام فصل را بخوانی.',
      library: 'درس‌ها، جلدها و فصل‌ها برای خواندن، و جست‌وجو در جزوه.',
      exams: 'آزمون، تمرین و نتیجه‌ها، جدا برای هر درس.',
      progress: 'چقدر خوانده‌ای، چند کارت یاد گرفته‌ای و نمره‌هایت چطور است.',
    },
    kinds: 'تستی و تشریحی',
    uses: 'سه راه برای کار با سوال‌ها',
    results: 'نتیجه چطور حساب می‌شود؟',
    resultLines: [
      'نمرهٔ هر آزمون از ۲۰ است و همهٔ سوال‌ها سهم برابر دارند.',
      'میانگین هر درس از آزمون‌های اخیرش می‌آید. تمرین و تکرار اشتباه‌ها در میانگین حساب نمی‌شود.',
      'هر سوال یکی از این سه حالت را دارد: بلدی، نیاز به تمرین، ندیده‌ای. آخرین جوابت آن را تعیین می‌کند.',
      'نتیجهٔ تستی و تشریحی هیچ‌وقت با هم جمع نمی‌شود.',
    ],
    cards: 'مرور و مرور آزاد',
    cardLines: [
      'مرور: کارت‌های نوبت امروز. جوابت نوبت بعدی هر کارت را تعیین می‌کند.',
      'مرور آزاد: هر کارتی، هر وقت. برنامهٔ مرورت تغییر نمی‌کند.',
    ],
  },

  /** Interactive (numbered) figures in lessons and the image viewer. */
  figure: {
    title: 'شکل تعاملی',
    hint: 'روی یک شماره کلیک کن تا نامش را ببینی.',
    viewerHint: 'روی شماره‌ها کلیک کن تا نامشان را ببینی؛ با چرخ ماوس یا دو انگشت بزرگش کن.',
    fullScreen: 'تمام‌صفحه',
    number: (n: number) => `شمارهٔ ${faDigits(n)}`,
    progress: (seen: number, total: number) => `${faDigits(seen)} از ${faDigits(total)} شماره را دیده‌ای`,
    showAll: 'نمایش همهٔ نام‌ها',
    hideAll: 'پنهان کردن نام‌ها',
    zoomIn: 'بزرگ‌تر',
    zoomOut: 'کوچک‌تر',
  },

  settings: {
    title: 'تنظیمات',
    account: 'همگام‌سازی و درس‌ها',
    coursesCount: (n: number) => `${faDigits(n)} درس اضافه کرده‌ای`,
    appearance: 'ظاهر',
    theme: 'پوسته',
    themeOptions: { system: 'خودکار', light: 'روشن', dark: 'تیره' },
    backdrop: 'عکس پس‌زمینه',
    backdropModes: { rotate: 'چرخشی', fixed: 'ثابت' } satisfies Record<BackdropMode, string>,
    backdropRotating: (name: string) => `چرخشی: هر روز یک جنگل تازه. امروز «${name}» است.`,
    backdropFixed: (name: string) => `ثابت: همیشه «${name}». برای عوض شدن هرروزه، «چرخشی» را بزن.`,
    /** Marks today's photograph among the thumbnails. */
    backdropToday: 'امروز',
    textSize: 'اندازهٔ متن مطالعه',
    textSample: 'خاک، بستر زندگی است.',
    study: 'مطالعه',
    newPerDay: 'کارت جدید در روز',
    newPerDayHint: 'برای هر درس جدا، فقط از فصل‌های خوانده‌شده. اگر درس تاریخ امتحان دارد، سایت خودش پخش می‌کند و این عدد سقف است.',
    retention: 'هدف یادآوری',
    retentionHint:
      'هر کارت وقتی دوباره می‌آید که احتمال یادآوری‌اش به این عدد برسد. عدد بالاتر یعنی مرور بیشتر. از مرور بعدی هر کارت اعمال می‌شود.',
    haptics: 'لرزش هنگام پاسخ',
    examDefaults: 'پیش‌فرض آزمون دلخواه',
    data: 'داده‌ها',
    contentVersion: 'نسخهٔ محتوا',
    contentStats: (courses: number, cards: number, questions: number) =>
      `${faDigits(courses)} درس، ${faDigits(cards)} کارت، ${faDigits(questions)} سوال`,
    appVersion: 'نسخهٔ برنامه',
    version: (v: string) => `نسخهٔ ${v}`,
    resetProgress: 'پاک کردن همهٔ پیشرفت‌ها',
    resetConfirmTitle: 'همهٔ پیشرفت‌ها پاک شود؟',
    resetConfirmMessage: 'سابقهٔ مرور کارت‌ها، آزمون‌ها و فصل‌های خوانده‌شده برای همیشه پاک می‌شود. محتوا دست نمی‌خورد.',
    resetConfirmMessageSynced:
      'سابقهٔ مرور کارت‌ها، آزمون‌ها و فصل‌های خوانده‌شده از این مرورگر پاک می‌شود و همگام‌سازی‌اش قطع می‌شود. پیشرفتِ روی سرور و دستگاه‌های دیگر دست نمی‌خورد.',
    resetDone: 'پیشرفت‌ها پاک شد.',
    /** Each key row: what it does, then the keys ('search' is ⌘K or Ctrl K). */
    shortcuts: {
      title: 'میان‌برهای صفحه‌کلید',
      groups: [
        { title: 'همه‌جا', keys: [['جست‌وجو', 'search', '/'], ['پرسش از جزوه', 'A'], ['بستن پنجره', 'Esc']] },
        { title: 'مرور', keys: [['نمایش جواب', 'Space'], ['امتیاز دادن', '1', '2', '3'], ['کارت‌های قبلی', '→'], ['متن درس', 'O'], ['ویرایش سوال', 'E']] },
        { title: 'آزمون', keys: [['نمایش یا ثبت جواب', 'Space'], ['انتخاب جواب یا نکته', '1', '…', '9'], ['سوال قبلی و بعدی', '→', '←']] },
        { title: 'خواندن سوال‌ها', keys: [['نمایش جواب', 'Space'], ['انتخاب گزینه', '1', '…', '4'], ['سوال قبلی و بعدی', '→', '←'], ['متن درس', 'O']] },
      ],
    } as { title: string; groups: { title: string; keys: string[][] }[] },
  },

  /** The photographs behind the app, by id. */
  backdrops: {
    'mossy-tree': 'درخت خزه‌پوش',
    sunbeams: 'پرتو خورشید',
    sunlit: 'جنگل آفتابی',
    fern: 'سرخس',
    'mossy-grove': 'بیشهٔ خزه‌ای',
    misty: 'جنگل مه‌آلود',
    boughs: 'شاخه‌های خزه‌پوش',
    beech: 'جنگل راش',
    dappled: 'سایه‌روشن',
  } satisfies Record<BackdropId, string>,

  examDates: {
    title: 'تاریخ امتحان',
    intro:
      'مرور هیچ کارتی به بعد از امتحان درسش نمی‌افتد: کارتی که نوبتش دیرتر بود، در روزهای مرور پایانی یک بار دیگر می‌آید. کارت‌های تازهٔ فصل‌های خوانده‌شده هم طوری پخش می‌شوند که تا یک هفته پیش از امتحان همه دیده شوند.',
    finalReview: (from: string, to: string) => `مرور پایانی: ${from} تا ${to} · روز قبل از امتحان آزاد است`,
    none: 'تاریخ امتحان ندارد',
    summary: (date: string, daysLeft: number) =>
      daysLeft > 1 ? `${date} · ${faDigits(daysLeft)} روز مانده` : daysLeft === 1 ? `${date} · فردا` : daysLeft === 0 ? `${date} · امروز` : `${date} · گذشته`,
    month: 'ماه',
    day: 'روز',
    add: 'افزودن تاریخ امتحان',
    addHint: 'با تاریخ امتحان، مرورها و کارت‌های تازه تا آن روز پخش می‌شوند.',
    remove: 'حذف تاریخ امتحان',
    daysLeft: 'روز مانده',
    past: 'امتحان گذشته است',
    today: 'امروز',
    tomorrow: 'فردا',
    exam: (date: string) => `امتحان: ${date}`,
    previousMonth: 'ماه قبل',
    nextMonth: 'ماه بعد',
    final: (from: string, to: string) => `مرور پایانی از ${from} تا ${to}؛ روز قبل از امتحان آزاد است.`,
    /** The settings row: how many courses have a date. */
    settingsSummary: (dates: string[]) => (dates.length > 0 ? dates.join('، ') : 'هیچ درسی تاریخ امتحان ندارد'),
  },

  courses: {
    title: 'مدیریت درس‌ها',
    studying: 'درس‌های تو',
    others: 'درس‌های دیگر',
    none: 'درسی برای افزودن نیست',
    noneMessage: 'وقتی درس تازه‌ای منتشر شود، با همگام‌سازی اینجا دیده می‌شود.',
    notConnected: 'برای دیدن و دریافت درس‌های تازه، اول با کد دعوتت وصل شو.',
    openSync: 'اتصال با کد دعوت',
    syncHint: 'درس‌های تازه و نسخه‌های به‌روزشده با همگام‌سازی می‌آیند.',
    add: 'افزودن',
    addAndDownload: (size: string) => `افزودن و دریافت (${size})`,
    download: 'دریافت درس',
    remove: 'برداشتن',
    inLibrary: 'اضافه شده',
    waiting: 'منتظر دریافت',
    waitingHint: 'با دکمهٔ «دریافت درس» یا همگام‌سازی، به این مرورگر می‌آید.',
    updateWaiting: 'نسخهٔ تازه آماده است',
    updateHint: 'با همگام‌سازی، نسخهٔ تازه جای این نسخه را می‌گیرد. پیشرفتت می‌ماند.',
    archived: 'دیگر ارائه نمی‌شود',
    needsConnection: 'برای دریافت این درس اول با کد دعوت وصل شو.',
    removeTitle: (title: string) => `«${title}» از درس‌هایت برداشته شود؟`,
    removeMessage: 'درس از فهرستت برداشته می‌شود ولی پیشرفتت در آن می‌ماند و با افزودن دوباره برمی‌گردد.',
    removeArchivedMessage:
      'این درس دیگر ارائه نمی‌شود: اگر برداشته شود دوباره نمی‌توانی اضافه‌اش کنی. پیشرفتت در آن می‌ماند.',
    removeConfirm: 'برداشتن',
  },

  sync: {
    title: 'همگام‌سازی',
    /** The round button beside every tab's title, by what a tap does. */
    buttonConnect: 'اتصال همگام‌سازی',
    buttonSync: 'همگام‌سازی',
    buttonError: 'خطای همگام‌سازی',
    notConnected: 'وصل نیست',
    connected: 'وصل است',
    ago: (span: string) => `${span} پیش`,
    intro: 'با کد دعوتت وصل شو تا پیشرفتت در اپ و وب یکی بماند و درس‌های تازه بیاید.',
    enterLabel: 'کد دعوت',
    enterPlaceholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
    connect: 'اتصال',
    codeLabel: 'کد همگام‌سازی',
    codeHint: 'با همین کد، گوشی یا مرورگر دیگرت را وصل کن. مثل رمز نگهش دار: هر کس آن را داشته باشد به پیشرفتت دسترسی دارد.',
    reveal: 'نمایش کد',
    copy: 'کپی کد',
    copied: 'کد کپی شد',
    syncNow: 'همگام‌سازی',
    autoHint: 'سایت خودش همگام می‌شود: وقتی بازش می‌کنی، وقتی به آن برمی‌گردی و کمی بعد از هر مرور. در اپ گوشی، دکمهٔ همگام‌سازی را بزن.',
    syncingProgress: 'در حال همگام‌سازی پیشرفت…',
    syncingCourses: 'در حال به‌روز کردن درس‌ها…',
    neverSynced: 'هنوز همگام نشده',
    lastSynced: (when: string) => `آخرین همگام‌سازی: ${when}`,
    justNow: 'همین الان',
    disconnect: 'خروج از این مرورگر',
    disconnectTitle: 'همگام‌سازی این مرورگر قطع شود؟',
    disconnectMessage:
      'پیشرفت و درس‌ها در این مرورگر می‌ماند ولی دیگر همگام نمی‌شود. با وارد کردن دوبارهٔ همین کد می‌توانی دوباره وصل شوی.',
    disconnectConfirm: 'قطع',
    disconnectFailed: 'برای خروج باید اینترنت وصل باشد. دوباره امتحان کن.',
    disconnected: 'همگام‌سازی این مرورگر قطع شد',
    hide: 'پنهان کردن',
    copyFailed: 'کپی نشد؛ کد را انتخاب و دستی کپی کن.',
    revealFailed: 'کد نیامد. اینترنت را بررسی کن.',
    errors: {
      offline: 'به سرور وصل نشد. اینترنت را بررسی کن و دوباره دکمهٔ همگام‌سازی را بزن.',
      invalid_code: 'این کد شناخته نشد. کد را دوباره بررسی کن.',
      server: 'سرور خطا داد. کمی بعد دوباره همگام‌سازی کن.',
      badFormat: 'کد باید ۲۴ حرف و عدد انگلیسی باشد.',
    },
  },

  search: {
    title: 'جست‌وجو و پرسش',
    placeholder: 'سؤال یا واژه‌ای از جزوه',
    hint: 'سؤالت را همان‌طور که به ذهنت می‌رسد بنویس. جوابش از خود جزوه پیدا می‌شود، و با یک کلیک به همان جای جزوه می‌روی.',
    examples: 'مثلاً',
    answer: 'جواب در جزوه',
    continues: 'ادامه‌اش در جزوه…',
    openAt: 'دیدن در جزوه',
    elsewhere: 'جاهای دیگر جزوه',
    chapters: 'فصل‌ها',
    cards: 'کارت‌ها',
    none: 'جوابی در جزوه پیدا نشد',
    noneMessage: 'با واژه‌های دیگری بپرس؛ اسم علمی یا فارسی‌اش را هم امتحان کن.',
    openChapter: 'رفتن به فصل',
    clear: 'پاک کردن جست‌وجو',
    keys: { open: 'باز کردن', move: 'جابه‌جایی' },
  },

  ask: {
    title: 'پرسش از جزوه',
    button: 'پرسش',
    writing: 'در حال نوشتن جواب',
    /** The way in, at the end of a chapter. */
    entryTitle: 'سؤالی ماند؟',
    entryMessage: 'بپرس؛ اول جزوهٔ همین فصل نگاه می‌شود و اگر لازم شد بقیهٔ جزوه.',
    /** What the questions are about: the page they were asked from, or everything. */
    pageCard: 'کارت روی صفحه',
    pageCourse: 'درس',
    pageFirst: 'اولویت با همین صفحه است',
    introTitle: 'هر چه از این فصل می‌خواهی بپرس',
    introCardTitle: 'دربارهٔ این کارت بپرس',
    introCourseTitle: 'دربارهٔ این درس بپرس',
    introAllTitle: 'از همهٔ جزوه‌ها بپرس',
    introMessage: 'اول جزوهٔ همین صفحه نگاه می‌شود و اگر جواب جای دیگری بود، بقیهٔ جزوه؛ آنچه در جزوه نیست، با «تکمیلی» جدا می‌شود.',
    introAllMessage: 'جواب از جزوهٔ همهٔ درس‌ها نوشته می‌شود؛ آنچه در جزوه نیست، با «تکمیلی» جدا می‌شود.',
    cardStarters: [
      'این کارت را ساده توضیح بده.',
      'یک مثال برای این کارت بزن.',
      'این کارت به کجای فصل مربوط است؟',
      'از موضوع این کارت یک سؤال تشریحی امتحانی بساز.',
    ],
    courseStarters: ['این درس دربارهٔ چیست؟', 'فصل‌های این درس را در چند خط معرفی کن.'],
    starters: [
      'این فصل را در چند خط خلاصه کن.',
      'مهم‌ترین نکته‌های امتحانی این فصل کدام‌اند؟',
      'از این فصل سه سؤال تشریحی امتحانی بساز.',
      'سخت‌ترین مفهوم این فصل را ساده توضیح بده.',
    ],
    placeholder: 'سؤالت را بپرس…',
    send: 'فرستادن پرسش',
    stop: 'توقف نوشتن جواب',
    stopped: 'نوشتن جواب را متوقف کردی.',
    cut: 'جواب بلند بود و نیمه‌کاره ماند.',
    more: 'ادامه بده',
    morePrompt: 'ادامهٔ جواب قبلی را بنویس.',
    retry: 'دوباره بپرس',
    caution: 'جواب را با جزوه بسنج؛ ممکن است اشتباه کند.',
    clear: 'پاک کردن گفتگو',
    clearTitle: 'این گفتگو پاک شود؟',
    clearMessage: 'پرسش‌ها و جواب‌های این گفتگو پاک می‌شوند.',
    clearConfirm: 'پاک کن',
    connectTitle: 'اول همگام‌سازی را وصل کن',
    connectMessage: 'پرسش‌ها از راه سرور همگام‌سازی جواب داده می‌شوند. با کد همگام‌سازی‌ات وصل شو.',
    connect: 'رفتن به همگام‌سازی',
    errors: {
      offline: 'به سرور نرسید. اینترنت را بررسی کن و دوباره بپرس.',
      invalid_code: 'کد همگام‌سازی پذیرفته نشد. از صفحهٔ همگام‌سازی دوباره وصل شو.',
      limit: (time: string) => `سهمیهٔ رایگان امروز تمام شد. از ساعت ${faDigits(time)} دوباره می‌شود پرسید.`,
      server: 'سرور نتوانست جواب بدهد. کمی بعد دوباره بپرس.',
      broken: 'جواب نیمه‌کاره ماند. دوباره بپرس.',
    },
  },

  /** The first page, before this browser is connected. */
  connect: {
    title: 'اتصال',
    welcome: 'به باغِ دانشت خوش آمدی',
    lead: 'درس‌ها، مرورها و آزمون‌هایت، روی صفحهٔ بزرگ؛ همان جایی که در گوشی رها کرده بودی.',
    codeTitle: 'کد همگام‌سازی‌ات را وارد کن',
    codeHelp: 'در اپ گوشی: تنظیمات، همگام‌سازی، «کد همگام‌سازی». می‌توانی کد را یک‌جا بچسبانی.',
    submit: 'ورود',
    private: 'کد فقط در همین مرورگر و پنهان از صفحه می‌ماند.',
    preparing: 'دارم درس‌هایت را می‌چینم…',
    preparingProgress: 'مرورها و پیشرفتت می‌آید…',
    preparingCourses: 'درس‌ها از قفسه برداشته می‌شوند…',
    failed: 'آوردن درس‌ها نیمه‌کاره ماند.',
    noCourses: 'هنوز درسی انتخاب نکرده‌ای.',
    points: ['جزوه و کتاب‌ها با متن کامل', 'مرور فاصله‌دار فلش‌کارت‌ها', 'آزمون تشریحی و تستی با نمره از ۲۰'],
  },

  shell: {
    main: 'بخش‌های اصلی',
    courses: 'درس‌های من',
    search: 'بپرس یا جست‌وجو کن',
    skip: 'رفتن به متن صفحه',
    trail: 'مسیر',
    toDark: 'پوستهٔ تیره',
    toLight: 'پوستهٔ روشن',
    offline: 'بی‌اینترنت هستی؛ درس‌ها و مرور کار می‌کنند.',
    updated: 'نسخهٔ تازهٔ سایت آماده است',
    reload: 'تازه کردن',
  },

  errors: {
    title: 'مشکلی پیش آمد',
    message: 'برنامه با خطا روبه‌رو شد. دوباره تلاش کن.',
  },
} as const;
