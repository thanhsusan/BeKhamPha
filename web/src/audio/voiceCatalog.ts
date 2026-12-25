import { VIETNAMESE_LETTERS, WORD_PUZZLES } from '../data/vietnameseLetters';
import { VIETNAMESE_NUMBERS } from '../data/mathLogicData';
import { BONDING_CARDS } from '../data/familyData';

export interface VoiceClipSpec {
  id: string;
  text: string;
}

const CORE_PROMPTS: VoiceClipSpec[] = [
  // Xưởng Chế Tạo Của Bé v4.0.0 (Southern Vietnamese - vi-VN-HoaiMyNeural)
  { id: 'maker_welcome', text: 'Chào con đến Xưởng Chế Tạo! Chọn xe rồi gắn bánh, cánh hay phao xong bấm Chạy Thử nha!' },
  { id: 'maker_workshop_tip', text: 'Chạm hoặc kéo đồ chơi bên dưới gắn vô khung rồi bấm nút xanh Chạy Thử nha!' },
  { id: 'maker_part_wheel', text: 'Bánh xe mới gắn vô rồi nè!' },
  { id: 'maker_part_monster', text: 'Oa! Bánh quái vật siêu to, chạy qua bùn ngon ơ luôn!' },
  { id: 'maker_part_float', text: 'Gắn phao nổi vô rồi, chạy xuống nước không sợ chìm nha!' },
  { id: 'maker_part_propeller', text: 'Chong chóng xoay vù vù! Lát nữa con bấm nút bay lên trời nha!' },
  { id: 'maker_part_jet', text: 'Động cơ tên lửa nè! Phóng vèo vèo luôn!' },
  { id: 'maker_part_wing', text: 'Gắn cánh lượn vô, bay qua thung lũng như chim luôn!' },
  { id: 'maker_part_cannon', text: 'Vòi phun nước sẵn sàng! Thấy lửa hay hoa khô là xịt liền nha!' },
  { id: 'maker_random', text: 'Hô biến! Ra cỗ máy siêu hài luôn nè!' },
  { id: 'maker_course_hills', text: 'Đồi Nắng Cầu Gỗ nè! Giữ nút chạy vượt dốc nha con!' },
  { id: 'maker_course_lagoon', text: 'Vịnh Biển Xanh nè! Nhớ gắn phao nổi để bơi qua nước nha!' },
  { id: 'maker_course_sky', text: 'Đảo Mây Cầu Vồng nè! Giữ nút bay lên trời cao nào!' },
  { id: 'maker_course_village', text: 'Thị Trấn Thân Yêu nè! Lái cỗ máy đi giúp Cô Mèo và Chú Gấu nha!' },
  { id: 'maker_water_sink', text: 'Ôi ục ục! Phao vịt cứu lên rồi! Về xưởng gắn thêm phao nổi thử lại nha!' },
  { id: 'maker_q_letter', text: 'Cổng chữ cái đang khóa! Tìm đúng chữ cái giống hình để mở cổng nha!' },
  { id: 'maker_q_math', text: 'Chú Gấu cần đủ đồ ăn nè! Chạm đếm rồi chọn đúng con số nha!' },
  { id: 'maker_q_shape', text: 'Cầu gỗ bị thiếu mảnh! Chọn đúng hình khối lắp vô cho xe qua nha!' },
  { id: 'maker_q_water', text: 'Có đốm lửa chặn đường kìa! Bấm giữ nút xịt nước dập tắt nha!' },
  { id: 'maker_mission_done', text: 'Hoan hô! Cư dân cảm ơn kỹ sư tí hon giỏi quá trời!' },
  { id: 'maker_family_card', text: 'Tuyệt vời quá! Mình làm thẻ yêu thương với Ba Má nha con!' },
  { id: 'maker_drive_tip', text: 'Giữ nút chạy để tiến lên, bấm nút bay hoặc nhảy vượt qua chướng ngại nha!' },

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
