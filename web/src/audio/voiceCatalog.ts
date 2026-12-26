import { VIETNAMESE_LETTERS, WORD_PUZZLES } from '../data/vietnameseLetters';
import { VIETNAMESE_NUMBERS } from '../data/mathLogicData';
import { BONDING_CARDS } from '../data/familyData';

export interface VoiceClipSpec {
  id: string;
  text: string;
}

const CORE_PROMPTS: VoiceClipSpec[] = [
  // Phòng Đồ Chơi Montessori v5.0.0 (Southern Vietnamese - vi-VN-HoaiMyNeural)
  {
    id: 'pok_shelf_welcome',
    text: 'Chào con đến phòng đồ chơi gỗ! Thích món nào, con chạm vô chơi tự nhiên nha!',
  },
  {
    id: 'pok_toy_marble',
    text: 'Máy bi gỗ kỳ diệu! Con xoay máng gỗ rồi thả bi nghe chuông ngân nha!',
  },
  {
    id: 'pok_toy_busy',
    text: 'Bảng bận rộn nè! Con bật công tắc, quay bánh răng, kéo khóa khám phá nha!',
  },
  {
    id: 'pok_toy_train',
    text: 'Tàu hỏa thị trấn gỗ! Con ghép thêm toa, kéo còi rồi cho tàu lăn bánh nha!',
  },
  {
    id: 'pok_toy_blobs',
    text: 'Nhạc sĩ đốm mềm! Chạm các bạn đốm hoặc cắm ghim gỗ tạo bản nhạc vui nha!',
  },
  {
    id: 'pok_toy_kitchen',
    text: 'Căn bếp ấm áp! Con thái rau củ, nấu súp thơm rồi đút cho bạn ăn nha!',
  },
  {
    id: 'pok_toy_blocks',
    text: 'Khối gỗ chữ và số! Con xếp tháp, tô chữ cái hoặc đặt số lên cân gỗ nha!',
  },
  {
    id: 'pok_family_box',
    text: 'Hộp thư yêu thương! Mình mở thẻ vui chơi cùng Ba Má nha con!',
  },
  {
    id: 'pok_balance_equal',
    text: 'Oa, hai bên cân bằng nhau rồi nè!',
  },
  // Cozy Kitchen ingredients
  { id: 'food_carrot', text: 'Cà rốt' },
  { id: 'food_tomato', text: 'Cà chua' },
  { id: 'food_avocado', text: 'Quả bơ' },
  { id: 'food_egg', text: 'Trứng gà' },
  { id: 'food_rice', text: 'Cơm trắng' },
  { id: 'food_fish', text: 'Cá tươi' },
  { id: 'food_banana', text: 'Chuối chín' },
  { id: 'food_berry', text: 'Dâu tây' },

  // Kept core feedback clips (cached)
  { id: 'home_welcome', text: 'Chào con nha! Mình chơi chút xíu hông?' },
  { id: 'praise_1', text: 'Hoan hô! Con giỏi quá trời!' },
  { id: 'praise_2', text: 'Hay quá con yêu ơi!' },
  { id: 'praise_3', text: 'Xuất sắc luôn nè!' },
  { id: 'praise_4', text: 'Đúng rồi! Thông minh quá!' },
  { id: 'praise_5', text: 'Chính xác! Tặng con ngôi sao nha!' },
  { id: 'praise_6', text: 'Giỏi quá! Ba Má tự hào lắm!' },
  { id: 'level_up', text: 'Hoan hô! Con lên cấp mới rồi nè!' },
  { id: 'try_1', text: 'Gần đúng rồi, thử lại nha con!' },
  { id: 'try_2', text: 'Không sao đâu, xem lại chút nha!' },
  { id: 'try_3', text: 'Chưa đúng rồi, chọn lại nha!' },
  { id: 'rest_lullaby', text: 'Tới giờ cho mắt nghỉ rồi, ra ôm Ba Má nha con!' },
];

export const VOICE_CATALOG: VoiceClipSpec[] = [
  ...VIETNAMESE_LETTERS.map((entry, idx) => ({
    id: `letter_${idx}`,
    text: `${entry.spokenName}. ${entry.word}.`,
  })),
  ...WORD_PUZZLES.map((p, idx) => ({
    id: `word_${idx}`,
    text: `${p.spokenWord}.`,
  })),
  ...VIETNAMESE_NUMBERS.map((label, idx) => ({
    id: `num_${idx}`,
    text: label,
  })),
  ...BONDING_CARDS.map((card, idx) => ({
    id: `bonding_${idx}`,
    text: card.prompt
      .replace(/\{name\}/g, 'Con')
      .replace(/\{dad\}/g, 'Ba')
      .replace(/\{mom\}/g, 'Má'),
  })),
  ...CORE_PROMPTS,
];
