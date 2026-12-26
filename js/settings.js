/* Shop details and the shelves on the home page. Books and categories are in books.xlsx. */
const SHOP = {
  name: 'Kitab Kor',
  whatsapp: '923319801600',
  phone: '0331 9801600',
  email: 'kitaabkor@gmail.com',
  address: 'Shop LG 8, Sheikh Yaseen Trade Center, Arbab Road Stop, University Road, Peshawar',
  // Sale prices apply until this moment, then the site returns to full prices by itself.
  saleEnds: '2027-01-05T23:59:59+05:00',
  // A book counts as new for this many days after its "Added on" date.
  newForDays: 60
};

/* Each shelf shows six books. Use category and sub (link names, as seen in the page address) or max (a price).
   A shelf with fewer than three books hides itself. */
const HOME_SHELVES = [
  { title: 'Pashto poetry', text: 'Hamza Shinwari, Ghani Khan and the poets who followed them.', category: 'poetry' },
  { title: 'Rs. 200 or less', text: 'Good books for a small budget.', max: 200, wall: '#1E6B73' },
  { title: 'English classics', text: 'Dostoyevsky, Kafka, Orwell, Camus and more.', category: 'fiction', sub: 'classics' }
];
