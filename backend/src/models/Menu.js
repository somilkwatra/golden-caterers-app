const mongoose = require('mongoose');

const SectionSchema = new mongoose.Schema(
  {
    name: { type: String, default: '' },
    items: { type: [String], default: [] }
  },
  { _id: false }
);

const MealSchema = new mongoose.Schema(
  {
    name: { type: String, default: '' },
    persons: { type: Number, default: null },
    price: { type: Number, default: null },
    // Stored as an ISO yyyy-MM-dd string (not a Date) to match the Angular date input format.
    date: { type: String, default: null },
    sections: { type: [SectionSchema], default: [] }
  },
  { _id: false }
);

const MenuSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true },
    venue: { type: String, required: true },
    // Stored as an ISO yyyy-MM-dd string (not a Date) to match the Angular date input format.
    programStartDate: { type: String, required: true },
    programEndDate: { type: String, default: null },
    meals: { type: [MealSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Menu', MenuSchema);
