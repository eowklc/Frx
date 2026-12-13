import { AccessoryDef, AchievementDef } from './types';

export const ACCESSORIES: AccessoryDef[] = [
  {
    id: 'acc_gauntlet',
    name: 'Găng Tay Đấu Sĩ',
    category: 'weapon',
    price: 220,
    description: 'Tăng +8% Sát thương cho mọi đòn đánh và kỹ năng.',
    color: '#EF4444',
    bonuses: { damagePct: 0.08 },
  },
  {
    id: 'acc_boots',
    name: 'Giày Lướt Gió',
    category: 'boots',
    price: 200,
    description: 'Tăng +10% Tốc độ di chuyển và độ linh hoạt.',
    color: '#38BDF8',
    bonuses: { speedPct: 0.10 },
  },
  {
    id: 'acc_armor',
    name: 'Giáp Titan Nhẹ',
    category: 'armor',
    price: 240,
    description: 'Tăng +10% Chỉ số Phòng thủ, giảm sát thương nhận vào.',
    color: '#94A3B8',
    bonuses: { defensePct: 0.10 },
  },
  {
    id: 'acc_ring',
    name: 'Nhẫn Sắc Bén',
    category: 'ring',
    price: 260,
    description: 'Tăng +8% Tỷ lệ Chí mạng (Critical Rate).',
    color: '#FACC15',
    bonuses: { critRatePct: 0.08 },
  },
  {
    id: 'acc_charm',
    name: 'Bùa Thời Gian',
    category: 'charm',
    price: 280,
    description: 'Giảm 10% Thời gian hồi chiêu của cả 3 kỹ năng.',
    color: '#2DD4BF',
    bonuses: { cooldownReductionPct: 0.10 },
  },
  {
    id: 'acc_bloodgem',
    name: 'Huyết Ngọc Sinh Mệnh',
    category: 'relic',
    price: 230,
    description: 'Tăng +8% HP tối đa khi vào trận.',
    color: '#F43F5E',
    bonuses: { hpPct: 0.08 },
  },
  {
    id: 'acc_rageorb',
    name: 'Ngọc Cuồng Nộ',
    category: 'relic',
    price: 250,
    description: 'Tăng +18% Tốc độ tích Nộ khi đánh hoặc nhận đòn.',
    color: '#F97316',
    bonuses: { rageGainPct: 0.18 },
  },
  {
    id: 'acc_scarf',
    name: 'Khăn Kháng Hiệu Ứng',
    category: 'armor',
    price: 210,
    description: 'Giảm 20% thời gian bị choáng, trói và làm chậm.',
    color: '#A855F7',
    bonuses: { statusResistPct: 0.20 },
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_win',
    title: 'Chiến Thắng Đầu Tiên',
    description: 'Giành chiến thắng trận đấu đầu tiên trong Chaos Arena.',
    reward: 150,
  },
  {
    id: 'ach_combo_10',
    title: 'Bậc Thầy Liên Hoàn',
    description: 'Thực hiện chuỗi Combo từ 10 hit trở lên trong một trận.',
    reward: 200,
  },
  {
    id: 'ach_combo_20',
    title: 'Vũ Điệu Hủy Diệt',
    description: 'Thực hiện chuỗi Combo từ 20 hit trở lên.',
    reward: 350,
  },
  {
    id: 'ach_expert_bot',
    title: 'Thợ Săn Cao Thủ',
    description: 'Đánh bại Bot ở độ khó Expert.',
    reward: 400,
  },
  {
    id: 'ach_collector_3',
    title: 'Nhà Sưu Tầm',
    description: 'Mở khóa ít nhất 3 nhân vật trong Shop.',
    reward: 300,
  },
  {
    id: 'ach_ten_kills',
    title: 'Đấu Sĩ Bất Bại',
    description: 'Tích lũy 10 mạng hạ gục (Kills).',
    reward: 250,
  },
];

export function getAccessoryById(id: string): AccessoryDef | undefined {
  return ACCESSORIES.find((a) => a.id === id);
}
