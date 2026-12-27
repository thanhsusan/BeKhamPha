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
    text: 'Dàn nhạc đốm mềm! Con kéo giãn các bạn đốm hoặc cắm ghim gỗ sáng tác nhạc vui nha!',
  },
  {
    id: 'pok_toy_tangram',
    text: 'Tranh ghép hình gỗ! Con kéo các khối gỗ vào khung hình, hoặc sang bảng hoa đối xứng sáng tạo nha!',
  },
  {
    id: 'pok_symmetry_intro',
    text: 'Hoa gỗ đối xứng! Con chọn hình và màu rồi chạm vẽ hoa văn tuyệt đẹp nha!',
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
  // Wooden Tangram living puzzle celebrations
  { id: 'tangram_fish', text: 'Hoan hô! Con ghép xong Cá Vàng Bơi rồi nè!' },
  { id: 'tangram_boat', text: 'Hoan hô! Con ghép xong Thuyền Buồm rồi nè!' },
  { id: 'tangram_rocket', text: 'Hoan hô! Con ghép xong Tên Lửa Vũ Trụ rồi nè!' },
  { id: 'tangram_house', text: 'Hoan hô! Con ghép xong Ngôi Nhà Ấm rồi nè!' },
  { id: 'tangram_butterfly', text: 'Hoan hô! Con ghép xong Bướm Mùa Xuân rồi nè!' },
  { id: 'tangram_dino', text: 'Hoan hô! Con ghép xong Khủng Long Con rồi nè!' },
  { id: 'tangram_cat', text: 'Hoan hô! Con ghép xong Mèo Con Và Len rồi nè!' },
  { id: 'tangram_duck', text: 'Hoan hô! Con ghép xong Vịt Vàng Bơi Hồ rồi nè!' },
  // Wooden Tangram shape names
  { id: 'shape_triangle', text: 'Hình tam giác' },
  { id: 'shape_square', text: 'Hình vuông' },
  { id: 'shape_rect', text: 'Hình chữ nhật' },
  { id: 'shape_rhombus', text: 'Hình thoi' },
  { id: 'shape_trapezoid', text: 'Hình thang' },
  { id: 'shape_hexagon', text: 'Hình lục giác' },
  { id: 'shape_semicircle', text: 'Nửa hình tròn' },
  { id: 'shape_circle', text: 'Hình tròn' },
  { id: 'shape_star', text: 'Ngôi sao gỗ' },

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
