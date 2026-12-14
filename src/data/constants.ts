import type { ColorOption } from "@/types";

export const SIZE_OPTIONS = ["4", "5", "6", "7", "8", "9", "10", "11", "12"];
export const KIDS_SIZE_OPTIONS = ["10C", "11C", "12C", "13C", "1Y", "2Y", "3Y"];

export const COLOR_OPTIONS: ColorOption[] = [
  { name: "Black", hex: "#111111" },
  { name: "White", hex: "#F5F5F5" },
  { name: "Volt", hex: "#C6FF00" },
  { name: "Red", hex: "#EF4444" },
  { name: "Navy", hex: "#1E3A8A" },
  { name: "Grey", hex: "#9CA3AF" },
  { name: "Tan", hex: "#B08458" },
  { name: "Pink", hex: "#EC4899" },
  { name: "Teal", hex: "#14B8A6" },
  { name: "Orange", hex: "#F59E0B" },
  { name: "Purple", hex: "#8B5CF6" },
  { name: "Brown", hex: "#7C4A26" },
];

export const MATERIALS = [
  "Engineered Mesh",
  "Flyknit Textile",
  "Full-Grain Leather",
  "Suede",
  "Canvas",
  "Synthetic Leather",
  "Patent Leather",
  "Recycled Polyester",
];

export const GENDERS = ["Men", "Women", "Unisex", "Kids"] as const;

export const SHOE_TYPES = [
  "Running",
  "Sneaker",
  "Basketball",
  "Casual",
  "Formal",
  "Training",
  "Walking",
  "Slip-On",
  "Boot",
];

export const INDIAN_LOCATIONS: { city: string; state: string; pin: string }[] = [
  { city: "Mumbai", state: "Maharashtra", pin: "400001" },
  { city: "Pune", state: "Maharashtra", pin: "411001" },
  { city: "Bengaluru", state: "Karnataka", pin: "560001" },
  { city: "New Delhi", state: "Delhi", pin: "110001" },
  { city: "Hyderabad", state: "Telangana", pin: "500001" },
  { city: "Chennai", state: "Tamil Nadu", pin: "600001" },
  { city: "Kolkata", state: "West Bengal", pin: "700001" },
  { city: "Ahmedabad", state: "Gujarat", pin: "380001" },
  { city: "Jaipur", state: "Rajasthan", pin: "302001" },
  { city: "Kochi", state: "Kerala", pin: "682001" },
  { city: "Lucknow", state: "Uttar Pradesh", pin: "226001" },
  { city: "Chandigarh", state: "Chandigarh", pin: "160017" },
  { city: "Indore", state: "Madhya Pradesh", pin: "452001" },
  { city: "Surat", state: "Gujarat", pin: "395003" },
];

export const FIRST_NAMES_M = [
  "Aarav", "Vihaan", "Arjun", "Rohan", "Kabir", "Ishaan", "Aditya", "Karan", "Rahul", "Siddharth",
  "Dev", "Nikhil", "Varun", "Aryan", "Yash", "Manav", "Pranav", "Rudra", "Arnav", "Neil",
];
export const FIRST_NAMES_F = [
  "Ananya", "Diya", "Saanvi", "Aadhya", "Isha", "Kavya", "Meera", "Riya", "Priya", "Tanvi",
  "Nisha", "Sneha", "Pooja", "Aisha", "Zara", "Ira", "Myra", "Anika", "Shreya", "Neha",
];
export const LAST_NAMES = [
  "Sharma", "Verma", "Patel", "Iyer", "Reddy", "Nair", "Gupta", "Mehta", "Kapoor", "Singh",
  "Rao", "Joshi", "Desai", "Bose", "Menon", "Chopra", "Malhotra", "Kulkarni", "Banerjee", "Shah",
];

export const STREETS = [
  "MG Road", "Linking Road", "Brigade Road", "Park Street", "Anna Salai", "FC Road",
  "Banjara Hills Rd 12", "Connaught Place", "CG Road", "Marine Drive", "Residency Road",
];
