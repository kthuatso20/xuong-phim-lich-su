const route='/api/short-images';
const openai='https://api.openai.com/v1/images/generations';
const noStore={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const visualStyles={
  'openai-photo':'cinematic historical reenactment, restrained documentary color palette, historically plausible materials',
  'openai-brick':'original interlocking toy-brick diorama with articulated brick figures, miniature photography, realistic lighting'
};
const compositions=['wide establishing shot','medium scene focused on the central event','closer visual of people, artifacts, or everyday life'];

function json(body,status=200) {
  return Response.json(body,{status,headers:noStore});
}

function connectionState(request,env) {
  const owner=env.STUDIO_OWNER_EMAIL?.trim().toLowerCase();
  if (!env.OPENAI_API_KEY || !owner) return 'setup';
  if (!request.headers.get('oai-authenticated-user-id')) return 'signin';
  const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  return email===owner ? 'ready' : 'forbidden';
}

function imagePrompt({title,detail,style,scene}) {
  return [
    'Create one vertical illustration for a historical explainer. This is an illustration, not an archival photograph.',
    'Visual treatment: '+visualStyles[style]+'. Composition: '+compositions[scene]+'.',
    'Historical topic: '+title+'.',
    'Narration context for this illustration: '+detail,
    'Use historically plausible architecture, objects and clothing. No typography, captions, logos, gore, or graphic violence.',
    'Keep the key subject inside the center of the frame for a vertical 9:16 crop. A clear single composition.'
  ].join('\n');
}

async function handleImages(request,env) {
  const state=connectionState(request,env);
  if (request.method==='GET') return json({state});
  if (request.method!=='POST') return json({message:'Phương thức không được hỗ trợ.'},405);
  if (request.headers.get('Origin')!==new URL(request.url).origin) {
    return json({message:'Yêu cầu tạo ảnh phải đến từ Xưởng phim.'},403);
  }
  if (state!=='ready') {
    const errors={
      setup:['Chưa cấu hình khóa OpenAI API.',503],
      signin:['Hãy đăng nhập ChatGPT trước khi tạo ảnh.',401],
      forbidden:['Tài khoản này chưa có quyền dùng khóa tạo ảnh của Xưởng phim.',403]
    };
    const [message,status]=errors[state];
    return json({message},status);
  }
  let data;
  try {
    const input=await request.text();
    if (input.length>2000) return json({message:'Mô tả cảnh quá dài.'},413);
    data=JSON.parse(input);
  } catch {
    return json({message:'Dữ liệu cảnh không hợp lệ.'},400);
  }
  const {title,detail,style,scene}=data??{};
  if (typeof title!=='string' || !title.trim() || title.length>120 ||
      typeof detail!=='string' || !detail.trim() || detail.length>1050 ||
      !Object.hasOwn(visualStyles,style) || !Number.isInteger(scene) || scene<0 || scene>=compositions.length) {
    return json({message:'Thiếu chủ đề, mô tả hoặc phong cách hợp lệ.'},400);
  }
  try {
    const response=await fetch(openai,{
      method:'POST',
      headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({
        model:'gpt-image-1.5',prompt:imagePrompt({title,detail,style,scene}),
        size:'1024x1536',quality:'medium',output_format:'jpeg',output_compression:87,n:1
      }),
      signal:AbortSignal.timeout(135000)
    });
    if (response.status===429) return json({message:'OpenAI đang giới hạn lượt tạo ảnh. Hãy kiểm tra hạn mức hoặc thử lại sau.'},429);
    if ([401,403].includes(response.status)) return json({message:'Khóa OpenAI chưa có quyền tạo ảnh hoặc đã hết hiệu lực.'},502);
    if (!response.ok) return json({message:'OpenAI chưa tạo được cảnh này. Hãy kiểm tra cấu hình hoặc thử chủ đề khác.'},502);
    const image=(await response.json()).data?.[0]?.b64_json;
    if (typeof image!=='string' || !image.length || image.length>8500000) {
      return json({message:'OpenAI không trả về một ảnh hợp lệ.'},502);
    }
    const binary=atob(image);
    const bytes=new Uint8Array(binary.length);
    for (let index=0;index<binary.length;index++) bytes[index]=binary.charCodeAt(index);
    return new Response(bytes,{
      headers:{...noStore,'Content-Type':'image/jpeg'}
    });
  } catch {
    return json({message:'Quá thời gian hoặc lỗi kết nối khi tạo ảnh OpenAI.'},504);
  }
}

export default {
  fetch(request,env) {
    if (new URL(request.url).pathname===route) return handleImages(request,env);
    return env.ASSETS.fetch(request);
  }
};
