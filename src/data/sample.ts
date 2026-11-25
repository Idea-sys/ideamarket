// SAMPLE DATA ONLY — not stored anywhere. In Yii2 this comes from
// controllers (e.g. Idea::find()->...->all()) and is passed to views.
import img1 from "@/assets/idea-1.jpg";
import img2 from "@/assets/idea-2.jpg";
import img3 from "@/assets/idea-3.jpg";
import img4 from "@/assets/idea-4.jpg";

export type Category = { id: number; name: string; icon: string; count: number };
export type Idea = {
  id: number;
  title: string;
  description: string;
  category_id: number;
  user_id: number;
  author: string;
  image_path: string;
  created_at: string; // Persian display date
  likes: number;
  comments: number;
  interests: number;
  status: "approved" | "pending" | "rejected";
};

export const categories: Category[] = [
  { id: 1, name: "خانه هوشمند", icon: "🏠", count: 128 },
  { id: 2, name: "لوازم اداری", icon: "💼", count: 86 },
  { id: 3, name: "کودک و آموزش", icon: "🧸", count: 74 },
  { id: 4, name: "آشپزخانه", icon: "🍳", count: 65 },
  { id: 5, name: "سلامت و ورزش", icon: "🏃", count: 59 },
  { id: 6, name: "محیط زیست", icon: "🌱", count: 47 },
];

const imgs = [img1, img2, img3, img4];
const raw: Array<[string, string, number, string, string, number, number, number]> = [
  [
    "گلدان هوشمند با نمایشگر رطوبت",
    "گلدانی که رطوبت خاک و نور را اندازه می‌گیرد و زمان آبیاری را روی نمایشگر کوچک نشان می‌دهد.",
    1,
    "سارا محمدی",
    "۱۴۰۵/۰۷/۲۰",
    342,
    48,
    120,
  ],
  [
    "پایه تاشوی بامبو برای لپ‌تاپ",
    "پایه ارگونومیک و سبک از چوب بامبو با شش زاویه قابل تنظیم برای کار در خانه و کافه.",
    2,
    "علی رضایی",
    "۱۴۰۵/۰۷/۱۸",
    289,
    31,
    97,
  ],
  [
    "کوله‌پشتی ماژولار کودک",
    "کوله‌پشتی با جیب‌های جداشدنی که همراه با رشد کودک تغییر شکل می‌دهد.",
    3,
    "نگار احمدی",
    "۱۴۰۵/۰۷/۱۵",
    254,
    40,
    88,
  ],
  [
    "آسیاب ادویه خورشیدی",
    "آسیاب برقی کوچک با شارژ خورشیدی برای سفر و آشپزخانه‌های بدون برق ثابت.",
    4,
    "مهدی کریمی",
    "۱۴۰۵/۰۷/۱۲",
    198,
    22,
    64,
  ],
  [
    "بطری آب یادآور",
    "بطری‌ای که با نور ملایم زمان نوشیدن آب را یادآوری می‌کند.",
    5,
    "زهرا حسینی",
    "۱۴۰۵/۰۷/۱۰",
    176,
    19,
    70,
  ],
  [
    "چراغ مطالعه از کاغذ بازیافتی",
    "چراغ رومیزی با بدنه کاغذ فشرده بازیافتی و نور گرم قابل تنظیم.",
    6,
    "رضا موسوی",
    "۱۴۰۵/۰۷/۰۸",
    150,
    15,
    41,
  ],
  [
    "سطل زباله تفکیک‌کننده خودکار",
    "سطلی که با حسگر، پسماند خشک و تر را جدا می‌کند.",
    6,
    "مریم صادقی",
    "۱۴۰۵/۰۷/۰۵",
    133,
    27,
    52,
  ],
  [
    "قفسه دیواری هوشمند ادویه",
    "قفسه‌ای که موجودی ادویه‌ها را با ترازوی کوچک اندازه می‌گیرد.",
    4,
    "حسین نوری",
    "۱۴۰۵/۰۷/۰۲",
    120,
    12,
    33,
  ],
];

export const ideas: Idea[] = raw.map(
  ([title, description, category_id, author, created_at, likes, comments, interests], i) => ({
    id: i + 1,
    title,
    description,
    category_id,
    author,
    created_at,
    likes,
    comments,
    interests,
    user_id: i + 10,
    image_path: imgs[i % 4]!,
    status: i === 6 ? "pending" : i === 7 ? "rejected" : "approved",
  }),
);

export const categoryName = (id: number) => categories.find((c) => c.id === id)?.name ?? "—";

export const sampleComments = [
  {
    id: 1,
    author: "کاوه",
    text: "ایده خیلی کاربردی است. اگر قیمت مناسب باشد حتماً می‌خرم.",
    date: "۲ روز پیش",
  },
  {
    id: 2,
    author: "شرکت نوآوران سبز",
    text: "علاقه‌مند به همکاری برای تولید آزمایشی هستیم.",
    date: "۵ روز پیش",
  },
  { id: 3, author: "لیلا", text: "پیشنهاد می‌کنم نسخه کوچک‌تری هم طراحی شود.", date: "۱ هفته پیش" },
];

export const plans = [
  {
    key: "free",
    name: "رایگان",
    price: "۰",
    period: "تومان / ماه",
    featured: false,
    features: ["مشاهده ایده‌های عمومی", "ذخیره تا ۱۰ ایده", "آمار پایه لایک"],
  },
  {
    key: "pro",
    name: "حرفه‌ای",
    price: "۴۹۰٬۰۰۰",
    period: "تومان / ماه",
    featured: true,
    features: [
      "همه امکانات رایگان",
      "آمار کامل علاقه خرید",
      "فیلتر پیشرفته",
      "تماس مستقیم با ایده‌پرداز",
      "ذخیره نامحدود",
    ],
  },
  {
    key: "enterprise",
    name: "سازمانی",
    price: "۱٬۴۹۰٬۰۰۰",
    period: "تومان / ماه",
    featured: false,
    features: [
      "همه امکانات حرفه‌ای",
      "گزارش‌های خروجی Excel",
      "چند کاربر برای تیم",
      "پشتیبانی اختصاصی",
    ],
  },
];
