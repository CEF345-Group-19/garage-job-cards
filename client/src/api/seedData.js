import { localDateISO } from '../lib/money.js';

function isoDaysAgo(days, hour = 9, minute = 15) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function isoDaysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return localDateISO(d);
}

/** Demo credentials shown on the Login screen in mock mode. */
export const DEMO_ACCOUNTS = [
  { id: 1, garageId: null, customerId: null, role: 'service_admin', fullName: 'Nadia Fon (Platform)', email: 'admin@garcard.cm', password: 'demo1234', phoneNumber: '670000000' },
  { id: 2, garageId: 1, customerId: null, role: 'garage_admin', fullName: 'Pa Tanyi Fon', email: 'owner@bueaauto.cm', password: 'demo1234', phoneNumber: '670000001' },
  { id: 3, garageId: 1, customerId: null, role: 'hod', fullName: 'Eng. Alain Njie', email: 'hod@bueaauto.cm', password: 'demo1234', phoneNumber: '675223344', department: 'mechanical' },
  { id: 4, garageId: 1, customerId: null, role: 'secretary', fullName: 'Clarisse Ashu', email: 'front@bueaauto.cm', password: 'demo1234', phoneNumber: '677001122' },
  { id: 5, garageId: 1, customerId: null, role: 'mechanic', fullName: 'Emmanuel Ngwa', email: 'emmanuel@bueaauto.cm', password: 'demo1234', phoneNumber: '677112233', department: 'mechanical' },
  { id: 6, garageId: 1, customerId: null, role: 'mechanic', fullName: 'Brice Tabi', email: 'brice@bueaauto.cm', password: 'demo1234', phoneNumber: '678445566', department: 'electrical' },
  { id: 7, garageId: 1, customerId: 1, role: 'customer', fullName: 'Mami Grace Ashu', email: 'grace@customer.cm', password: 'demo1234', phoneNumber: '677234510' },
  { id: 8, garageId: 2, customerId: null, role: 'garage_admin', fullName: 'Elias Mokube', email: 'owner@limbecoastal.cm', password: 'demo1234', phoneNumber: '699110022' },
];

export function buildSeedState() {
  const garages = [
    {
      id: 1,
      publicId: 'g-1001-buea-auto',
      name: 'Buea Auto Centre',
      address: 'Mile 17, Molyko, Buea',
      contactNumber: '670 000 001',
      email: 'info@bueaauto.cm',
      subscriptionPlan: 'Pro Monthly',
      vatEnabled: true,
      vatRate: 19.25,
      currency: 'XAF',
      isSuspended: false,
    },
    {
      id: 2,
      publicId: 'g-1002-limbe-coastal',
      name: 'Limbe Coastal Motors',
      address: 'Down Beach Road, Limbe',
      contactNumber: '699 110 022',
      email: 'desk@limbecoastal.cm',
      subscriptionPlan: 'Standard Monthly',
      vatEnabled: false,
      vatRate: 0,
      currency: 'XAF',
      isSuspended: true,
    },
  ];

  const users = DEMO_ACCOUNTS.map(({ password: _password, ...rest }) => ({
    ...rest,
    isActive: true,
  }));

  const customers = [
    { id: 1, garageId: 1, fullName: 'Mami Grace Ashu', phoneNumber: '677 234 510', alternativePhone: '651 900 120', email: 'grace@customer.cm' },
    { id: 2, garageId: 1, fullName: 'Mr. Divine Ndi', phoneNumber: '651 890 342', alternativePhone: null, email: 'divine.ndi@mail.cm' },
    { id: 3, garageId: 1, fullName: 'Dr. Pauline Mbah', phoneNumber: '655 301 884', alternativePhone: null, email: 'pmbah@ubuea.cm' },
    { id: 4, garageId: 1, fullName: 'Mr. Bertrand Enow', phoneNumber: '670 456 219', alternativePhone: '694 220 110', email: null },
    { id: 5, garageId: 1, fullName: 'Mrs. Clarisse Eyong', phoneNumber: '694 112 708', alternativePhone: null, email: 'ceyong@mail.cm' },
    { id: 6, garageId: 1, fullName: 'Mr. Samuel Fru', phoneNumber: '680 719 420', alternativePhone: null, email: null },
    { id: 7, garageId: 1, fullName: 'Mr. Elvis Tambe', phoneNumber: '674 881 205', alternativePhone: null, email: 'etambe@mail.cm' },
    { id: 8, garageId: 1, fullName: 'Mme. Mireille Ngo', phoneNumber: '691 334 890', alternativePhone: null, email: 'mireille@mail.cm' },
    { id: 9, garageId: 1, fullName: 'Chief Martin Eko', phoneNumber: '679 550 112', alternativePhone: '650 112 340', email: null },
    { id: 10, garageId: 1, fullName: 'Miss Sandrine Bessem', phoneNumber: '653 412 009', alternativePhone: null, email: 'sandrine@mail.cm' },
    { id: 11, garageId: 1, fullName: 'Mr. Roland Agbor', phoneNumber: '676 908 441', alternativePhone: null, email: null },
    { id: 12, garageId: 1, fullName: 'Pastor Peter Atem', phoneNumber: '672 199 803', alternativePhone: null, email: 'patem@mail.cm' },
    { id: 13, garageId: 2, fullName: 'Limbe Private Client', phoneNumber: '699 888 777', alternativePhone: null, email: null },
  ];

  const vehicles = [
    { id: 1, garageId: 1, customerId: 1, registrationNumber: 'SW 219 BC', brand: 'Honda', model: 'CR-V', modelYear: 2016, chassisNumber: '2HKRM4H7XGH102938', engineNumber: 'K24W9-44012' },
    { id: 2, garageId: 1, customerId: 1, registrationNumber: 'SW 882 DE', brand: 'Toyota', model: 'Yaris', modelYear: 2014, chassisNumber: 'JTDBT4K31E1209876', engineNumber: '1NZFE-33891' },
    { id: 3, garageId: 1, customerId: 2, registrationNumber: 'LT 482 AA', brand: 'Toyota', model: 'Corolla', modelYear: 2013, chassisNumber: '2T1BU4EE5DC998123', engineNumber: '2ZRFE-55401' },
    { id: 4, garageId: 1, customerId: 3, registrationNumber: 'SW 663 EF', brand: 'Honda', model: 'Civic', modelYear: 2012, chassisNumber: '19XFB2F59CE011223', engineNumber: 'R18Z1-90211' },
    { id: 5, garageId: 1, customerId: 4, registrationNumber: 'SW 104 AB', brand: 'Toyota', model: 'RAV4', modelYear: 2015, chassisNumber: '2T3BFREV4FW223344', engineNumber: '2ARFE-11456' },
    { id: 6, garageId: 1, customerId: 5, registrationNumber: 'LT 905 DE', brand: 'Hyundai', model: 'Tucson', modelYear: 2018, chassisNumber: 'KM8J33A4XJU667788', engineNumber: 'G4NA-88712' },
    { id: 7, garageId: 1, customerId: 6, registrationNumber: 'NW 318 CA', brand: 'Hyundai', model: 'Accent', modelYear: 2017, chassisNumber: 'KMHCT4AE5HU331100', engineNumber: 'G4FC-77123' },
    { id: 8, garageId: 1, customerId: 7, registrationNumber: 'SW 771 AD', brand: 'Toyota', model: 'Hilux', modelYear: 2019, chassisNumber: 'MROFZ29G701554433', engineNumber: '1GD-44321' },
    { id: 9, garageId: 1, customerId: 8, registrationNumber: 'CE 412 BB', brand: 'Hyundai', model: 'Santa Fe', modelYear: 2016, chassisNumber: 'KM8SM4HF5GU778811', engineNumber: 'G6DF-20911' },
    { id: 10, garageId: 1, customerId: 9, registrationNumber: 'SW 501 AA', brand: 'Toyota', model: 'Land Cruiser Prado', modelYear: 2017, chassisNumber: 'JTEBH3FJ90K112299', engineNumber: '1KD-99812' },
    { id: 11, garageId: 1, customerId: 10, registrationNumber: 'SW 944 BC', brand: 'Honda', model: 'Fit', modelYear: 2015, chassisNumber: '3HGGK5H80FM445566', engineNumber: 'L15B1-30445' },
    { id: 12, garageId: 1, customerId: 11, registrationNumber: 'LT 209 CA', brand: 'Toyota', model: 'Camry', modelYear: 2014, chassisNumber: '4T1BF1FK8EU881122', engineNumber: '2ARFE-77331' },
    { id: 13, garageId: 1, customerId: 12, registrationNumber: 'SW 328 DF', brand: 'Nissan', model: 'Frontier', modelYear: 2016, chassisNumber: '1N6AD0EV3GN554422', engineNumber: 'VQ40-12009' },
    { id: 14, garageId: 2, customerId: 13, registrationNumber: 'SW 001 LM', brand: 'Toyota', model: 'Corolla', modelYear: 2011, chassisNumber: null, engineNumber: null },
  ];

  // One job card in every single workflow status (Decision 5) + Cancelled.
  const jobCards = [
    {
      id: 1010, garageId: 1, jobNumber: 'JC-2027-0010', customerId: 4, vehicleId: 5,
      department: 'mechanical', status: 'received',
      mileageKm: 118400, fuelLevelPercent: 55,
      customerComplaint: 'Engine misfires when starting cold in the morning near Molyko.',
      expectedCompletionAt: isoDaysFromNow(2),
      createdAt: isoDaysAgo(0, 8, 10), updatedAt: isoDaysAgo(0, 8, 10),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'Minor dent on right front fender.',
      availableAccessories: ['Spare wheel', 'Jack', 'Warning triangle'],
      assignedMechanicIds: [],
      statusHistory: [],
      estimateTotalXaf: 0, estimateApproved: false, balanceXaf: 0, billingStatus: null,
    },
    {
      id: 1009, garageId: 1, jobNumber: 'JC-2027-0009', customerId: 2, vehicleId: 3,
      department: 'electrical', status: 'diagnosing',
      mileageKm: 96320, fuelLevelPercent: 40,
      customerComplaint: 'Check engine light on and dashboard battery warning flickers.',
      expectedCompletionAt: isoDaysFromNow(2),
      createdAt: isoDaysAgo(0, 8, 45), updatedAt: isoDaysAgo(0, 9, 20),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'No visible exterior damage.',
      availableAccessories: ['Spare wheel', 'Radio faceplate'],
      assignedMechanicIds: [6],
      statusHistory: [],
      estimateTotalXaf: 0, estimateApproved: false, balanceXaf: 0, billingStatus: null,
    },
    {
      id: 1008, garageId: 1, jobNumber: 'JC-2027-0008', customerId: 1, vehicleId: 1,
      department: 'mechanical', status: 'waiting_for_approval',
      mileageKm: 84210, fuelLevelPercent: 60,
      customerComplaint: 'Squeaking front brakes and slight pulling right when stopping.',
      expectedCompletionAt: isoDaysFromNow(1),
      createdAt: isoDaysAgo(1, 9, 0), updatedAt: isoDaysAgo(0, 9, 30),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'Scratches on rear bumper left corner.',
      availableAccessories: ['Spare wheel', 'Jack', 'First-aid kit'],
      assignedMechanicIds: [5],
      statusHistory: [],
      estimateTotalXaf: 34500, estimateApproved: false, balanceXaf: 0, billingStatus: null,
    },
    {
      id: 1007, garageId: 1, jobNumber: 'JC-2027-0007', customerId: 8, vehicleId: 9,
      department: 'painting_panel', status: 'in_progress',
      mileageKm: 71500, fuelLevelPercent: 30,
      customerComplaint: 'Panel beating and repainting of left rear door after parking scrape.',
      expectedCompletionAt: isoDaysFromNow(3),
      createdAt: isoDaysAgo(2, 10, 15), updatedAt: isoDaysAgo(0, 10, 0),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'Deep scrape and dent on left rear door panel.',
      availableAccessories: ['Spare wheel', 'Jack'],
      assignedMechanicIds: [5],
      statusHistory: [],
      estimateTotalXaf: 85000, estimateApproved: true, balanceXaf: 0, billingStatus: null,
    },
    {
      id: 1006, garageId: 1, jobNumber: 'JC-2027-0006', customerId: 9, vehicleId: 10,
      department: 'mechanical', status: 'waiting_for_parts',
      mileageKm: 142000, fuelLevelPercent: 75,
      customerComplaint: 'Timing belt tensioner noise; waiting for OEM belt kit from Douala.',
      expectedCompletionAt: isoDaysFromNow(4),
      createdAt: isoDaysAgo(3, 8, 30), updatedAt: isoDaysAgo(1, 14, 0),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'Clean body.',
      availableAccessories: ['Spare wheel', 'Jack', 'Wheel spanner', 'Extinguisher'],
      assignedMechanicIds: [5],
      statusHistory: [],
      estimateTotalXaf: 112000, estimateApproved: true, balanceXaf: 0, billingStatus: null,
    },
    {
      id: 1005, garageId: 1, jobNumber: 'JC-2027-0005', customerId: 5, vehicleId: 6,
      department: 'mechanical', status: 'completed',
      mileageKm: 63900, fuelLevelPercent: 50,
      customerComplaint: 'Full 10 000 km service: synthetic oil change, oil filter and air filter.',
      expectedCompletionAt: isoDaysFromNow(0),
      createdAt: isoDaysAgo(1, 11, 0), updatedAt: isoDaysAgo(0, 11, 15),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'Small stone chip on windscreen.',
      availableAccessories: ['Spare wheel', 'Triangle'],
      assignedMechanicIds: [5],
      statusHistory: [],
      estimateTotalXaf: 43500, estimateApproved: true, balanceXaf: 43500, billingStatus: 'current',
    },
    {
      id: 1004, garageId: 1, jobNumber: 'JC-2027-0004', customerId: 6, vehicleId: 7,
      department: 'electrical', status: 'quality_check',
      mileageKm: 52100, fuelLevelPercent: 65,
      customerComplaint: 'AC blower not spinning on speed 3 and weak headlight relay.',
      expectedCompletionAt: isoDaysFromNow(0),
      createdAt: isoDaysAgo(2, 9, 30), updatedAt: isoDaysAgo(0, 10, 45),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'None.',
      availableAccessories: ['Spare wheel', 'Jack'],
      assignedMechanicIds: [6],
      statusHistory: [],
      estimateTotalXaf: 29500, estimateApproved: true, balanceXaf: 29500, billingStatus: 'current',
    },
    {
      id: 1003, garageId: 1, jobNumber: 'JC-2027-0003', customerId: 7, vehicleId: 8,
      department: 'mechanical', status: 'ready_for_collection',
      mileageKm: 89450, fuelLevelPercent: 80,
      customerComplaint: 'Fuel filter replacement, injector cleaning and brake check.',
      expectedCompletionAt: isoDaysFromNow(0),
      createdAt: isoDaysAgo(3, 9, 0), updatedAt: isoDaysAgo(0, 8, 20),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'Scratches inside cargo bed.',
      availableAccessories: ['Spare wheel', 'Jack', 'Fire extinguisher'],
      assignedMechanicIds: [5],
      statusHistory: [],
      estimateTotalXaf: 51500, estimateApproved: true, balanceXaf: 0, billingStatus: 'current',
    },
    {
      id: 1002, garageId: 1, jobNumber: 'JC-2027-0002', customerId: 3, vehicleId: 4,
      department: 'electrical', status: 'collected',
      mileageKm: 104300, fuelLevelPercent: 45,
      customerComplaint: 'Battery drains overnight; alternator output check.',
      expectedCompletionAt: isoDaysFromNow(-1),
      createdAt: isoDaysAgo(4, 10, 0), updatedAt: isoDaysAgo(1, 16, 30),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'None.',
      availableAccessories: ['Spare wheel', 'Jack'],
      assignedMechanicIds: [6],
      statusHistory: [],
      estimateTotalXaf: 60000, estimateApproved: true, balanceXaf: 0, billingStatus: 'current',
    },
    {
      id: 1001, garageId: 1, jobNumber: 'JC-2027-0001', customerId: 10, vehicleId: 11,
      department: 'painting_panel', status: 'cancelled',
      mileageKm: 77800, fuelLevelPercent: 35,
      customerComplaint: 'Full bumper respray quote requested.',
      expectedCompletionAt: null,
      createdAt: isoDaysAgo(5, 13, 0), updatedAt: isoDaysAgo(4, 10, 15),
      createdByUserId: 4, receivedByName: 'Clarisse Ashu',
      visibleDamage: 'Scuffed front bumper.',
      availableAccessories: ['Spare wheel'],
      assignedMechanicIds: [],
      statusHistory: [
        {
          id: 1,
          previousStatus: 'waiting_for_approval',
          newStatus: 'cancelled',
          changedByName: 'Miss Sandrine Bessem',
          reason: 'Customer rejected estimate (decided to postpone painting).',
          changedAt: isoDaysAgo(4, 10, 15),
        },
      ],
      estimateTotalXaf: 48000, estimateApproved: false, balanceXaf: 0, billingStatus: null,
    },
  ];

  // Today's revenue summary for dashboard KPI
  const payments = [
    { id: 1, garageId: 1, jobCardId: 1003, amountXaf: 51500, paymentMethod: 'mtn_momo', transactionId: 'MOMO-270102-8831', paidAt: isoDaysAgo(0, 9, 5) },
    { id: 2, garageId: 1, jobCardId: 1002, amountXaf: 60000, paymentMethod: 'cash', transactionId: null, paidAt: isoDaysAgo(1, 16, 20) },
  ];

  return {
    nextJobId: 1011,
    nextCustomerId: 14,
    nextVehicleId: 15,
    nextHistoryId: 2,
    garages,
    users,
    customers,
    vehicles,
    jobCards,
    payments,
  };
}
