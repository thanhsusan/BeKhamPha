import { VIETNAMESE_LETTERS, WORD_PUZZLES } from '../data/vietnameseLetters';
import { VIETNAMESE_NUMBERS } from '../data/mathLogicData';
import { BONDING_CARDS } from '../data/familyData';

export interface VoiceClipSpec {
  id: string;
  text: string;
}

const CORE_PROMPTS: VoiceClipSpec[] = [
  { id: 'home_welcome', text: 'Chào con nha! Mình chơi chút xíu hông?' },
  { id: 'home_repeat', text: 'Chạm vô hòn đảo con thích để chơi nha!' },
  { id: 'home_sun', text: 'Ông mặt trời chào con nè!' },

  { id: 'town_world_intro', text: 'Thành phố Xe cộ nè! Giữ nút chạy để lái xe vượt đồi nha!' },
  { id: 'town_drive_intro', text: 'Giữ nút chạy để lái xe, bấm nhảy qua dốc nha!' },
  { id: 'town_garage_intro', text: 'Chọn kiểu xe, màu sơn, bánh xe rồi bấm lái ra đường nha!' },
  { id: 'town_rescue_fire', text: 'Chạm giữ ngọn lửa để xịt nước cứu mèo con nha!' },
  { id: 'town_rescue_airlift', text: 'Kéo trực thăng cẩu đồ chơi về bãi đáp chữ H nha!' },
  { id: 'town_rescue_wash', text: 'Chà bọt biển lên vết bùn rửa xe sạch bóng nha!' },
  { id: 'town_rail_intro', text: 'Gạt cần chuyển ray đưa tàu về đúng nhà ga nha!' },

  { id: 'dino_world_intro', text: 'Thung lũng Khủng long nè! Chạm đồ ăn cho khủng long ăn lớn nhanh nha!' },
  { id: 'dino_nursery_intro', text: 'Chạm hoặc kéo đồ ăn cho khủng long ăn, rồi đội nón tắm bọt nha!' },
  { id: 'dino_adventure_intro', text: 'Giữ nút chạy và bấm nhảy để cứu trứng vàng về tổ nha!' },
  { id: 'fossil_dig_intro', text: 'Chà tay quét cát rồi chạm lật tìm hai thẻ giống nhau nha!' },
  { id: 'dino_clinic_intro', text: 'Chọn dụng cụ bên phải chạm vô bạn khủng long để khám bệnh nha!' },

  { id: 'letters_world_intro', text: 'Vườn Chữ Cái nè! Chạm hoặc kéo đúng bánh chữ cho Măm Măm ăn nha!' },
  { id: 'letters_monster_intro', text: 'Chạm hoặc kéo đúng bánh chữ vô miệng quái vật Măm Măm nha!' },
  { id: 'letters_catch_intro', text: 'Chạm dù hoặc kéo khinh khí cầu bắt đúng chữ nha!' },
  { id: 'letters_train_intro', text: 'Chạm hoặc kéo thùng chữ xếp lên toa tàu để ghép từ nha!' },

  { id: 'math_world_intro', text: 'Xưởng Toán Vui nè! Chạm đếm đồ chơi rồi chọn số đúng nha!' },
  { id: 'logic_world_intro', text: 'Xưởng Tư Duy nè! Ghép các khối gỗ vô đúng khung hình nha!' },
  { id: 'family_world_intro', text: 'Ngôi nhà Gia đình nè! Kéo rau củ vô nồi nấu canh nha!' },
  { id: 'family_cook_stir', text: 'Chạm khuấy nồi canh cho chín thơm nha!' },
  { id: 'family_cook_serve', text: 'Chạm vô Ông, Bà, Ba, Má để múc canh mời cả nhà nha!' },
  { id: 'family_bonding_intro', text: 'Đọc thẻ yêu thương rồi ôm Ba Má thật chặt nha!' },

  { id: 'town_intro', text: 'Thành phố Xe cộ nè!' },
  { id: 'town_night', text: 'Trời tối rồi, bật đèn xe nha!' },
  { id: 'town_day', text: 'Trời sáng rồi nè!' },
  { id: 'town_rain', text: 'Mưa rơi mát quá!' },
  { id: 'town_rocket', text: 'Ba, hai, một, phóng!' },
  { id: 'town_train', text: 'Tu tu! Tàu chạy nha!' },
  { id: 'town_fire', text: 'Có lửa nè, xịt nước lẹ!' },
  { id: 'town_fire_done', text: 'Dập tắt rồi! Giỏi quá!' },
  { id: 'town_crate_ok', text: 'Thêm một thùng rồi nè!' },
  { id: 'town_mission_done', text: 'Xếp xong rồi, giỏi quá trời!' },

  { id: 'dino_intro', text: 'Thung lũng Khủng Long nè!' },
  { id: 'dino_tree', text: 'Rung cây táo rơi nè!' },
  { id: 'dino_egg_tap', text: 'Cộc cộc! Chạm nữa nha!' },
  { id: 'dino_trex', text: 'Khủng long bạo chúa!' },
  { id: 'dino_longneck', text: 'Khủng long cổ dài!' },
  { id: 'dino_triceratops', text: 'Khủng long ba sừng!' },
  { id: 'dino_puppy', text: 'Cún con gâu gâu!' },
  { id: 'dino_elephant', text: 'Voi con vòi dài!' },
  { id: 'dino_yummy', text: 'Ngon quá! Cảm ơn con nha!' },
  { id: 'dino_music_intro', text: 'Gõ đá nhạc chơi nha!' },
  { id: 'dino_volcano', text: 'Bùm! Phun sao lấp lánh!' },
  { id: 'dino_quiz_trex', text: 'Tìm bạn Khủng long bạo chúa nha!' },
  { id: 'dino_quiz_longneck', text: 'Tìm bạn Khủng long cổ dài nha!' },
  { id: 'dino_quiz_triceratops', text: 'Tìm bạn Khủng long ba sừng nha!' },
  { id: 'dino_quiz_puppy', text: 'Tìm bạn Cún con gâu gâu nha!' },
  { id: 'dino_quiz_elephant', text: 'Tìm bạn Voi con vòi dài nha!' },

  { id: 'letters_intro', text: 'Vườn Chữ Cái nè!' },
  { id: 'letters_trace_intro', text: 'Kéo xe chạy theo nét đứt nha!' },
  { id: 'letters_trace_next', text: 'Giỏi lắm! Nét tiếp theo nha!' },
  { id: 'letters_word_intro', text: 'Kéo chữ vào ô trống nha!' },

  { id: 'math_count_intro', text: 'Chạm đếm đồ chơi rồi chọn số nha!' },
  { id: 'math_balance_intro', text: 'Kéo quả cân cho thăng bằng nha!' },
  { id: 'math_balance_done', text: 'Cân bằng rồi! Giỏi quá!' },
  { id: 'math_add_intro', text: 'Đếm hết có mấy chiếc xe nè?' },
  { id: 'math_sub_intro', text: 'Chạm bể bóng bay rồi đếm nha!' },
  { id: 'math_compare_intro', text: 'Bên nào nhiều sao hơn nè?' },

  { id: 'logic_puzzle_intro', text: 'Ghép hình gỗ vô khung nha!' },
  { id: 'logic_tower_intro', text: 'Xây tháp gỗ cao rồi phá nha!' },
  { id: 'logic_pattern_intro', text: 'Toa cuối đặt hình nào nè?' },
  { id: 'logic_sort_intro', text: 'Phân loại vô đúng giỏ nha!' },
  { id: 'logic_sort_wrong', text: 'Chưa đúng giỏ, thử lại nha!' },

  { id: 'family_cook_intro', text: 'Kéo rau củ vô nồi canh nha!' },
  { id: 'family_cook_done', text: 'Canh chín thơm rồi! Giỏi quá!' },
  { id: 'family_chores_flower', text: 'Giữ bình tưới hoa cho Má nha!' },
  { id: 'family_chores_toys', text: 'Cất đồ chơi vô thùng nha con!' },
  { id: 'family_chores_water', text: 'Mời Ba Má uống nước mát ạ!' },
  { id: 'family_emotions_intro', text: 'Hôm nay con thấy sao nè?' },
  { id: 'family_teddy_hug', text: 'Ôm Gấu ấm quá, Gấu cười rồi!' },
  { id: 'family_breath', text: 'Hít sâu vô, thở ra nhẹ nè!' },

  { id: 'emo_happy', text: 'Vui quá trời luôn!' },
  { id: 'emo_sad', text: 'Buồn thì ôm Má hay Gấu nha con.' },
  { id: 'emo_angry', text: 'Giận thì hít thở sâu cho êm nha.' },
  { id: 'emo_surprised', text: 'Oa! Ngạc nhiên quá chừng!' },
  { id: 'emo_loved', text: 'Cả nhà thương con lắm!' },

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

  // Unified Adventure v3.0.0
  { id: 'adv_title_intro', text: 'Chào con nha! Bấm nút xanh để lái xe đi phiêu lưu cùng bạn khủng long nào!' },
  { id: 'adv_pitstop_intro', text: 'Trạm độ xe nè! Chọn kiểu xe, bánh xe và bạn khủng long rồi bấm lái tiếp nha!' },
  { id: 'adv_drive_tip', text: 'Giữ nút chạy để lái xe, bấm nhảy qua dốc và gom ngôi sao nha!' },
  { id: 'adv_ch1_intro', text: 'Chặng một! Thung lũng Khủng long nè! Giữ nút chạy lên đường nào!' },
  { id: 'adv_ch2_intro', text: 'Chặng hai! Bãi biển Kho báu nè! Lái xe đi tìm rương vàng nha!' },
  { id: 'adv_ch3_intro', text: 'Chặng ba! Đồi Kẹo Cầu Vồng nè! Chạy xe thôi nào!' },
  { id: 'adv_ch4_intro', text: 'Chặng bốn! Đường về nhà cùng Ba Má nè! Cố lên nha con!' },
  { id: 'adv_q_dino_feed', text: 'Bạn khủng long đói bụng rồi! Chạm đồ ăn hợp với bạn để mở cổng nha!' },
  { id: 'adv_q_letter_gate', text: 'Quái vật Măm Măm giữ cầu kìa! Đưa đúng bánh chữ cái để hạ cầu nha!' },
  { id: 'adv_q_math_bridge', text: 'Cầu báu vật đang đóng! Chạm đếm rồi chọn đúng con số để mở cầu nha!' },
  { id: 'adv_q_fossil_dig', text: 'Quét sạch cát rồi lật tìm hai thẻ giống nhau để lấy chìa khóa vàng nha!' },
  { id: 'adv_q_fire_rescue', text: 'Có lửa chặn đường rồi! Chạm giữ ngọn lửa xịt nước dập tắt nha!' },
  { id: 'adv_q_word_train', text: 'Tàu ghép từ đang chờ! Chạm hoặc kéo thùng chữ lên toa tàu nha!' },
  { id: 'adv_q_dino_clinic', text: 'Bạn khủng long bị đau chút xíu! Chọn dụng cụ bên phải khám cho bạn nha!' },
  { id: 'adv_q_math_balance', text: 'Chạm quả cân bỏ lên đĩa cho cân thăng bằng để mang quà về nhà nha!' },
  { id: 'adv_q_family_camp', text: 'Về tới nhà với Ba Má rồi! Đọc thẻ yêu thương rồi bấm trái tim nha con!' },
  { id: 'adv_chapter_clear', text: 'Hoan hô! Qua chặng rồi! Tặng con quà mới, mình đi tiếp nha!' },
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
