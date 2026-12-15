// Dán toàn bộ đoạn mã này vào Cloudflare Workers (gói miễn phí 100.000 lượt/ngày)
// Sau đó vào Settings -> Variables and Secrets của Worker để thêm 2 biến Secret:
//   1. BOT_TOKEN : mã token từ @BotFather
//   2. CHAT_ID   : mã chat ID của bạn (lấy từ @userinfobot)

const ALLOWED_ORIGIN = 'https://linlynn-1990.github.io';
const LINK_RE = /(https?:\/\/|www\.|t\.me\/|[a-z0-9-]+\.(com|net|org|io|vn|dev|app|xyz|info|biz|me|co)(\/|\b))/i;

function corsHeaders(origin) {
  const allow = origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN;
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function jsonRes(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== 'POST') {
      return jsonRes({ ok: false, error: 'Method not allowed' }, 405, origin);
    }
    if (origin && origin !== ALLOWED_ORIGIN) {
      return jsonRes({ ok: false, error: 'Origin not allowed' }, 403, origin);
    }

    try {
      const form = await request.formData();
      const type = String(form.get('type') || 'Góp ý').slice(0, 60);
      const word = String(form.get('word') || 'N/A').slice(0, 80);
      const message = String(form.get('message') || '').trim().slice(0, 800);
      const photo = form.get('photo');

      if (!message) {
        return jsonRes({ ok: false, error: 'Nội dung góp ý không được để trống.' }, 400, origin);
      }
      if (LINK_RE.test(message)) {
        return jsonRes({ ok: false, error: 'Không cho phép chèn đường link web vào góp ý.' }, 400, origin);
      }

      const textBody = `📩 [${type}]\n🔤 Từ: ${word}\n💬 Nội dung:\n${message}`;
      const tgBase = `https://api.telegram.org/bot${env.BOT_TOKEN}`;

      if (photo && typeof photo === 'object' && photo.size > 0) {
        if (!/^image\/(jpeg|png|webp)$/i.test(photo.type) || photo.size > 2.5 * 1024 * 1024) {
          return jsonRes({ ok: false, error: 'Chỉ chấp nhận ảnh JPG/PNG/WEBP dưới 2.5 MB.' }, 400, origin);
        }
        const tgForm = new FormData();
        tgForm.append('chat_id', env.CHAT_ID);
        tgForm.append('photo', photo, 'feedback.jpg');
        tgForm.append('caption', textBody.slice(0, 1000));

        const tgRes = await fetch(`${tgBase}/sendPhoto`, { method: 'POST', body: tgForm });
        const tgData = await tgRes.json();
        if (!tgData.ok) return jsonRes({ ok: false, error: 'Telegram từ chối gửi ảnh.' }, 502, origin);
      } else {
        const tgRes = await fetch(`${tgBase}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: env.CHAT_ID,
            text: textBody,
            disable_web_page_preview: true,
          }),
        });
        const tgData = await tgRes.json();
        if (!tgData.ok) return jsonRes({ ok: false, error: 'Telegram từ chối gửi tin nhắn.' }, 502, origin);
      }

      return jsonRes({ ok: true }, 200, origin);
    } catch (err) {
      return jsonRes({ ok: false, error: 'Lỗi xử lý yêu cầu.' }, 500, origin);
    }
  },
};