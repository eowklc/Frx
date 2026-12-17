import React, { useState } from 'react';
import { X, Sparkles, Gift, Copy, Check, ArrowRight } from 'lucide-react';
import { soundEngine } from '../game/audio';

interface WhatsNewModalProps {
  onClose: () => void;
  onGoToCredits: () => void;
}

const UPDATE_ITEMS = [
  {
    badge: 'ĐẤU SĨ MỚI · LÀM LẠI · UPDATE 6',
    badgeClass: 'bg-rose-500/20 border-rose-400/50 text-rose-300',
    title: 'Đấu Sĩ Mới Chou & Làm Lại Tanjiro (Hơi Thở Mặt Trời)',
    details: [
      'Chou (Mới): Nguyệt Trảm (3 trảm trắng + vòng mặt trăng mini), Thường Dạ Cô Nguyệt Vô Gian (16 trảm 8 hướng + 32 trăng khuyết mini bay không quy tắc), Vạn Nguyệt Trảm và Nộ Quái Vật kiếm dài gấp rưỡi.',
      'Tanjiro (Làm lại từ Kensei): Nội tại Nhịp Đập Cuối Cùng; Chiêu thường Thủy Trảm, Long Hải (Rồng Nước uốn éo), Sinh Sinh Lưu Chuyển (combo hất tung gây choáng); Nộ Hơi Thở Mặt Trời: Huyễn Nhật Hồng (dính đòn tốc biến ra sau chém), Viêm Vũ (dịch chuyển chém lửa), Luyện Ngục (Rồng Lửa auto-aim).',
    ],
  },
  {
    badge: 'CÂN BẰNG & KỸ NĂNG',
    badgeClass: 'bg-sky-500/20 border-sky-400/50 text-sky-300',
    title: 'Cân Bằng Gojo, Sukuna, Uraume, Kashimo & Hana',
    details: [
      'Gojo: Cả 3 chiêu đều phá Block ở cả dạng Thường lẫn Nộ; Vô Hạ Hạn kích hoạt dưới 10% máu sẽ hồi lại khi hồi máu vượt 40% HP.',
      'Sukuna & Uraume: Cân bằng sát thương chiêu 1 & 3 dạng Nộ; Thiên Thạch Băng của Uraume rơi tại vị trí ngẫu nhiên và giảm sát thương theo khoảng cách.',
      'Kashimo: Đấm thường đủ 10 lần thì lần đấm thứ 11 đánh ra tia Sét bùng nổ gây Choáng và reset bộ đếm.',
      'Hana: Đang bay mà bị Choáng sẽ rơi xuống và không thể bay trong 6 giây tới.',
    ],
  },
  {
    badge: 'BẢN ĐỒ ĐỘC QUYỀN',
    badgeClass: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300',
    title: '3 Map Đặc Biệt Mới Với Platform Độc Quyền',
    details: [
      'Thiên Đàn Mây Trời: Bệ Bật Lò Xo Mây tung đấu sĩ lên không trung cực cao.',
      'Tuyến Tàu Cao Tốc: Sàn Bay Di Động (Moving Platform) lướt ngang liên tục qua lại.',
      'Lò Rèn Băng Chuyền: Băng Chuyền Tăng Tốc đẩy nhân vật kết hợp Bệ Bật trung tâm.',
    ],
  },
  {
    badge: 'CỬA HÀNG & THÀNH TỰU',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
    title: 'Giảm Điều Kiện Mở Khóa Còn 5 Trận Expert & Thành Tựu Mới',
    details: [
      'Mua nhân vật trong Cửa hàng: Giảm điều kiện từ 10 xuống còn 5 trận thắng Bot Expert dùng chính nhân vật đó.',
      'Thêm 4 Thành Tựu mới dành riêng cho thử thách Expert và Boss Expert cùng Vòng Quay May Mắn mỗi ngày!',
    ],
  },
];

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({ onClose, onGoToCredits }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    soundEngine.playSfx('click');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText('UDP6').catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-[#141824] border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-[#0F131F]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-none">
                Có gì mới?
              </h2>
              <p className="text-[11px] font-mono-num text-amber-400 font-bold mt-0.5">
                BẢN CẬP NHẬT UPDATE 6 · FRX ARENA
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              onClose();
            }}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Changelog Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5">
          {UPDATE_ITEMS.map((item) => (
            <div
              key={item.title}
              className="bg-[#0F131F] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-mono-num font-bold uppercase ${item.badgeClass}`}
                >
                  {item.badge}
                </span>
                <h3 className="font-display text-lg sm:text-xl font-bold uppercase text-white">
                  {item.title}
                </h3>
              </div>
              <ul className="space-y-1 text-xs sm:text-[13px] text-slate-300 leading-relaxed list-disc pl-4">
                {item.details.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>
            </div>
          ))}

          {/* Giftcode Highlight Card */}
          <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-400/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
                <Gift className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-bold uppercase text-amber-300">
                  Giftcode Quà Tặng Update 6 (+300 Vàng)
                </div>
                <div className="text-xs text-slate-300">
                  Nhập mã{' '}
                  <strong className="font-mono-num text-white bg-slate-900 px-2 py-0.5 rounded border border-amber-400/40">
                    UDP6
                  </strong>{' '}
                  tại mục <strong>Credits</strong> để nhận ngay <strong>300 Vàng</strong>!
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopy}
                className="px-3 min-h-[38px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Đã chép' : 'Copy mã'}
              </button>
              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  onGoToCredits();
                }}
                className="px-3.5 min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
              >
                Nhập ngay
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0F131F] flex justify-end">
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              onClose();
            }}
            className="px-6 min-h-[40px] rounded-lg bg-red-600 hover:bg-red-500 text-white font-display text-lg font-bold uppercase tracking-wide transition-colors"
          >
            Đã hiểu, chiến thôi!
          </button>
        </div>
      </div>
    </div>
  );
};
