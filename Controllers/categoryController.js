import Category from '../Models/categoryModel.js';

// Seed default categories if DB is empty
const defaultCategories = [
  { name: 'Cardiologist', icon: 'heart-pulse' },
  { name: 'Gynecologist', icon: 'flower-outline' },
  { name: 'Dentist', icon: 'tooth-outline' },
  { name: 'Neurologist', icon: 'brain' },
];

// @desc    Get all doctor categories
// @route   GET /api/category
// @access  Public
export const getCategories = async (req, res) => {
  try {
    let categories = await Category.find();

    // Self-seed if database has no categories
    if (categories.length === 0) {
      await Category.insertMany(defaultCategories);
      categories = await Category.find();
    }

    res.status(200).json({
      success: true,
      categories: categories.map(cat => ({
        id: cat._id.toString(),
        name: cat.name,
        icon: cat.icon,
      })),
    });
  } catch (err) {
    console.error('GetCategories Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};
