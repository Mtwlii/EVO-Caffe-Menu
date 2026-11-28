// English for DEFAULT venue data that is stored in the database in Arabic (default shift and tier names). Shown through D(), never through T():
// the stored value stays as the venue typed it, only the display changes, and only when it equals one of these defaults.
export const DATA: Record<string, string> = {
  "صباحية": "Morning", "مسائية": "Evening", "صباحي": "Morning", "مسائي": "Evening", "ليلي": "Night", "فردي": "Single", "زوجي": "Double", "عادي": "Regular",
  "شكراً لزيارتكم": "Thank you for visiting", "نورتونا": "Thanks for visiting us", "نتمنى نشوفكم قريب": "See you soon", "نورتنا، هستناك تنورنا تاني": "Thanks for coming, see you again", "إيصال": "Receipt", "2 يد": "2 controllers", "4 يد": "4 controllers",
};
