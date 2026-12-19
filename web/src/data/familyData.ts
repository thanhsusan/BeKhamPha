export interface BondingCard {
  id: string;
  title: string;
  icon: 'hug' | 'smile' | 'whisper' | 'highfive' | 'story' | 'help';
  prompt: string;
  praise: string;
}

export const BONDING_CARDS: BondingCard[] = [
  {
    id: 'hug_mom',
    title: 'Cái ôm ấm áp',
    icon: 'hug',
    prompt: '{name} ơi, hãy chạy lại ôm {mom} thật chặt và nói: Con yêu {mom} nhiều lắm!',
    praise: 'Ôi, cái ôm của {name} thật ấm áp! Cả nhà yêu con nhất!',
  },
  {
    id: 'highfive_dad',
    title: 'Đập tay siêu nhân',
    icon: 'highfive',
    prompt: '{name} hãy đập tay thật kêu với {dad} và cười thật tươi nào!',
    praise: 'Bốp! Siêu nhân {name} và {dad} ăn ý quá đi mất!',
  },
  {
    id: 'thank_you',
    title: 'Lời cảm ơn lễ phép',
    icon: 'smile',
    prompt: 'Bé hãy nhìn vào mắt {dad} hoặc {mom} và nói: Con cảm ơn {dad} {mom} đã chơi cùng con ạ!',
    praise: '{name} ngoan và lễ phép quá! Chú khủng long Bibo vỗ tay khen con nè!',
  },
  {
    id: 'whisper_love',
    title: 'Thì thầm bí mật',
    icon: 'whisper',
    prompt: 'Bé hãy ghé sát tai {mom} và thì thầm một điều con thích nhất hôm nay nhé!',
    praise: 'Bí mật ngọt ngào quá! {mom} nghe thấy là vui cả ngày luôn!',
  },
  {
    id: 'dino_walk',
    title: 'Bước chân khủng long',
    icon: 'highfive',
    prompt: 'Cả nhà cùng đứng dậy giả làm khủng long dậm chân rầm rầm quanh phòng 5 bước nào!',
    praise: 'Rầm rầm rầm! Gia đình khủng long vui nhộn quá!',
  },
  {
    id: 'tidy_together',
    title: 'Bàn tay chăm chỉ',
    icon: 'help',
    prompt: '{name} hãy cùng {dad} {mom} cất gọn một món đồ chơi gần con nhất nhé!',
    praise: 'Hoan hô {name} gọn gàng! Con là người lớn rồi đấy!',
  },
  {
    id: 'kiss_cheek',
    title: 'Nụ hôn gió',
    icon: 'hug',
    prompt: 'Bé hãy gửi một nụ hôn gió thật ngọt ngào tới {dad} và {mom} nào!',
    praise: 'Chụt! Nụ hôn gió bay trúng tim {dad} {mom} rồi nè!',
  },
  {
    id: 'favorite_color',
    title: 'Tìm màu sắc quanh nhà',
    icon: 'smile',
    prompt: 'Bé hãy chỉ cho {dad} {mom} xem trong phòng có đồ vật nào màu xanh hoặc màu đỏ nhé!',
    praise: 'Mắt {name} tinh như chim ưng vậy! Giỏi quá!',
  },
  {
    id: 'deep_breath_hug',
    title: 'Thở cùng nhau',
    icon: 'story',
    prompt: '{name} và {mom} cùng hít một hơi thật sâu, rồi thổi phù thật nhẹ như thổi bong bóng nhé!',
    praise: 'Tuyệt vời! Lòng mình nhẹ nhàng và bình yên quá!',
  },
  {
    id: 'water_invite',
    title: 'Mời cả nhà uống nước',
    icon: 'help',
    prompt: 'Bé hãy hỏi xem {dad} hoặc {mom} có muốn uống một ngụm nước mát không nhé!',
    praise: '{name} biết quan tâm đến mọi người quá! Thật đáng khen!',
  },
  {
    id: 'story_question',
    title: 'Kể chuyện vui',
    icon: 'story',
    prompt: '{dad} {mom} hãy hỏi {name} xem hôm nay điều gì làm con cười vui nhất nhé!',
    praise: 'Những câu chuyện của gia đình mình thật quý giá!',
  },
  {
    id: 'shoulder_pat',
    title: 'Đấm lưng cho Bố Mẹ',
    icon: 'hug',
    prompt: 'Bé dùng đôi bàn tay nhỏ nhắn đấm lưng nhẹ nhẹ cho {dad} hoặc {mom} 5 cái nào!',
    praise: 'Ôi, đỡ mỏi hẳn luôn! Cảm ơn bác sĩ tí hon {name} nhé!',
  },
];

export interface EmotionCard {
  id: 'happy' | 'sad' | 'angry' | 'surprised' | 'loved';
  label: string;
  color: string;
  speech: string;
}

export const EMOTION_CARDS: EmotionCard[] = [
  {
    id: 'happy',
    label: 'Vui vẻ',
    color: '#FFD166',
    speech: 'Khi vui vẻ, mình cười tươi và chia sẻ niềm vui với {dad} {mom} nhé!',
  },
  {
    id: 'sad',
    label: 'Buồn bã',
    color: '#8FBCE6',
    speech: 'Khi buồn, bé có thể ôm {mom} hoặc bạn gấu bông, mọi người luôn bên con.',
  },
  {
    id: 'angry',
    label: 'Tức giận',
    color: '#F26B5B',
    speech: 'Khi tức giận, mình cùng hít vào thật sâu và thở ra nhẹ nhàng để cơn giận bay đi nhé!',
  },
  {
    id: 'surprised',
    label: 'Ngạc nhiên',
    color: '#9B7EDE',
    speech: 'Oa! Khi thấy điều mới lạ, mắt mình tròn xoe thật đáng yêu!',
  },
  {
    id: 'loved',
    label: 'Yêu thương',
    color: '#FF758F',
    speech: 'Cả nhà luôn yêu thương {name} vô điều kiện!',
  },
];
