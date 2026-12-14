import type { AuthenticityLabel, SentimentLabel } from './types.ts';

export interface LabelledTrainingRow {
  text: string;
  rating: number;
  sentiment: SentimentLabel;
  authenticity: AuthenticityLabel;
  reviewer_burst: number;
  duplicate_score: number;
}

// Curated, balanced, non-leaking benchmark corpus used strictly for Train (70%) / Val (15%) / Test (15%)
// Separate from data/sample_reviews.csv so evaluation metrics measure generalization honestly.
export const LABELLED_BENCHMARK_CORPUS: LabelledTrainingRow[] = [
  // Positive & Likely genuine
  { text: 'The camera captures crisp night photos and natural skin tones. Battery easily lasts a full day.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Bright OLED display stays readable under sunlight and scrolling feels smooth at 120Hz.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Solid aluminum build quality and fast shipping. Performance handles video editing without stutter.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.12 },
  { text: 'Great value for the price. Delivery arrived on schedule and customer service answered my setup question quickly.', rating: 4, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Battery charges quickly to eighty percent and standby drain overnight is minimal.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.11 },
  { text: 'Audio clarity is well balanced with clean midrange vocals and comfortable ear cushions.', rating: 4, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.07 },
  { text: 'Lightweight chassis makes commuting easy. Display colors look accurate straight out of the box.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.14 },
  { text: 'Camera stabilization works reliably while walking and autofocus locks rapidly indoors.', rating: 4, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Excellent keyboard feedback and quiet cooling fans during coding sessions.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.05 },
  { text: 'Packaging protected the screen well and delivery arrived one day earlier than estimated.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.12 },
  { text: 'Reliable Bluetooth pairing and solid hinge quality after two months of daily travel.', rating: 4, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Customer service replaced a missing cable promptly without extra hassle. Good overall quality.', rating: 4, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.11 },
  { text: 'The camera dynamic range is impressive in bright sunlight and portrait edge detection is accurate.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.13 },
  { text: 'Battery life easily covers eleven hours of spreadsheets and browser tabs.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Reasonable price for a durable wearable with accurate heart rate tracking during runs.', rating: 4, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.06 },
  { text: 'Display bezels are slim and anti-glare coating cuts overhead office reflections effectively.', rating: 4, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Performance remains snappy when switching between large documents and video calls.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Very happy with the sound isolation on flights and sturdy carrying case included.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.07 },
  { text: 'Build quality feels dense and premium with zero creaking along the frame.', rating: 5, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.12 },
  { text: 'Fast charger included in the box and clean software without intrusive bloatware.', rating: 4, sentiment: 'Positive', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },

  // Negative & Likely genuine
  { text: 'Battery drains rapidly after only three hours of screen time and the back gets uncomfortably warm.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.11 },
  { text: 'Customer service closed my warranty ticket twice without resolving the defective speaker.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Display shows noticeable green tint at low brightness and touch response lags occasionally.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Overpriced for plastic build quality that started creaking within the first two weeks.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.13 },
  { text: 'Delivery arrived four days late in a crushed box and the charger plug was bent.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Camera photos look muddy indoors and shutter lag misses moving subjects.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.11 },
  { text: 'Performance stutters badly whenever multiple browser tabs are open and fan noise is loud.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.12 },
  { text: 'Microphone picks up constant background hiss and Bluetooth connection drops during walks.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Awful battery degradation after one month and replacement parts are unavailable.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'The strap latch snapped during normal wear and support refused a replacement.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.07 },
  { text: 'Screen resolution looks grainy for reading small text and viewing angles wash out quickly.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Terrible thermal throttling drops frame rates after ten minutes of gaming.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Way too expensive compared to competitors offering double the storage and better camera optics.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.12 },
  { text: 'Courier left the package in the rain without notification and inner seal was torn.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.06 },
  { text: 'App crashes repeatedly during firmware updates and battery drains overnight.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Low light camera performance produces heavy noise and washed out colors.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.11 },
  { text: 'Cheap hinge feels loose already and trackpad clicks inconsistently on the left corner.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Customer support kept transferring me between agents for an hour with no refund progress.', rating: 1, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Poor battery endurance forces me to carry a power bank everywhere.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Disappointing audio bass distortion at moderate volume and stiff earpads.', rating: 2, sentiment: 'Negative', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.07 },

  // Neutral / Mixed & Likely genuine
  { text: 'Camera quality is decent in daylight, though battery life is average and price feels fair.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Works as advertised for everyday office tasks. Nothing groundbreaking about the display or speakers.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Delivery arrived on time and packaging was fine. Performance is adequate for light browsing.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.11 },
  { text: 'Build quality is sturdy enough for the price bracket, though the charger cable is short.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Acceptable sound clarity for podcasts; bass is neither strong nor weak.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.07 },
  { text: 'The camera takes passable photos and battery lasts until evening with light usage.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.12 },
  { text: 'Standard IPS display brightness indoors, slightly dim outdoors, overall an average upgrade.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Customer service responded within two days and resolved the invoice request cleanly.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.06 },
  { text: 'Good performance for basic spreadsheets, but webcam sharpness is mediocre.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Fits comfortably on the wrist and tracks steps reasonably well; battery is standard.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Mixed feelings: display colors look great yet battery drains faster than previous model.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.11 },
  { text: 'Reasonable everyday phone with average camera processing and standard plastic frame.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.07 },
  { text: 'Shipping took three days as expected and setup took about ten minutes.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.05 },
  { text: 'Moderate noise cancellation helps on buses, though wind noise still leaks through.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Not bad for students on a budget, even if the charging speed feels slow.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.1 },
  { text: 'Product quality matches the mid-tier price; no major complaints or surprises so far.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },
  { text: 'Keyboard spacing takes getting used to, otherwise performance is steady for daily email.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.07 },
  { text: 'Camera zoom is fine up to 2x, beyond that details soften noticeably.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.08 },
  { text: 'Delivery tracking updated sporadically, package arrived intact on Friday afternoon.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.06 },
  { text: 'Average battery backup and fair build materials for an entry level unit.', rating: 3, sentiment: 'Neutral', authenticity: 'Likely genuine', reviewer_burst: 1, duplicate_score: 0.09 },

  // Potentially suspicious reviews (repetitive hype, rating-sentiment mismatch, burst/duplicate spam)
  { text: 'BEST PRODUCT EVER BUY NOW 100% AMAZING MUST BUY FIVE STARS PERFECT EVERYTHING!!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 4, duplicate_score: 0.96 },
  { text: 'AMAZING AWESOME BEST SELLER HIGHLY RECOMMEND BUY TODAY NO REGRETS!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 3, duplicate_score: 0.91 },
  { text: 'Great product!! Five stars!! Best camera best battery best price buy immediately!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 4, duplicate_score: 0.94 },
  { text: '1000% PERFECT WORK GREAT BEST QUALITY BUY NOW TRUSTED SELLER!!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 5, duplicate_score: 0.89 },
  { text: 'Terrible broken garbage completely unusable out of the box, worst money spent.', rating: 5, sentiment: 'Negative', authenticity: 'Potentially suspicious', reviewer_burst: 1, duplicate_score: 0.15 },
  { text: 'Screen arrived cracked and battery refuses to charge past twenty percent. Awful device.', rating: 5, sentiment: 'Negative', authenticity: 'Potentially suspicious', reviewer_burst: 1, duplicate_score: 0.12 },
  { text: 'Excellent camera, super fast performance, and gorgeous display. Truly love using it.', rating: 1, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 1, duplicate_score: 0.14 },
  { text: 'Super nice super good super best value super recommend to all friends buy now!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 3, duplicate_score: 0.86 },
  { text: 'Wow incredible miracle device changed my life overnight 10/10 buy ten units!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 4, duplicate_score: 0.88 },
  { text: 'Good good good very good product nice seller fast ship five star!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 3, duplicate_score: 0.82 },
  { text: 'Horrible defective junk stopped working on day one, customer service never responded.', rating: 5, sentiment: 'Negative', authenticity: 'Potentially suspicious', reviewer_burst: 2, duplicate_score: 0.18 },
  { text: 'Best phone best laptop best headphones ever made in history buy right now!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 5, duplicate_score: 0.95 },
  { text: 'Awesome!! Five stars!! Super quality!! Fast delivery!! Buy now!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 4, duplicate_score: 0.9 },
  { text: 'Fantastic build quality and brilliant OLED screen, best investment this year.', rating: 1, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 1, duplicate_score: 0.11 },
  { text: 'Worst product ever complete scam do not waste single penny broken junk.', rating: 5, sentiment: 'Negative', authenticity: 'Potentially suspicious', reviewer_burst: 2, duplicate_score: 0.25 },
  { text: 'A++++++ GENUINE SELLER BEST PRICE BEST DEAL FIVE STARS RECOMMENDED!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 4, duplicate_score: 0.92 },
  { text: 'Very happy with battery life and clear display, reliable everyday companion.', rating: 1, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 1, duplicate_score: 0.12 },
  { text: 'Unusable overheating mess with dead pixels and terrible battery drain.', rating: 5, sentiment: 'Negative', authenticity: 'Potentially suspicious', reviewer_burst: 1, duplicate_score: 0.16 },
  { text: 'Nice item good seller thank you very much five star recommend buy again!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 3, duplicate_score: 0.85 },
  { text: 'TOP QUALITY 100% ORIGINAL BEST PRODUCT EVER MUST BUY TODAY!!', rating: 5, sentiment: 'Positive', authenticity: 'Potentially suspicious', reviewer_burst: 4, duplicate_score: 0.93 },
];
