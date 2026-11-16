/* eslint-disable */
/**
 * Lõi của prototype RMMS v8.2 chạy bên trong app React (sinh tự động bằng genLegacy.py, không sửa tay).
 * Gồm: mô phỏng bệnh viện + robot (mock server dùng chung) và các hàm vẽ màn hình CHƯA chuyển sang component React.
 * Màn nào đã có component React thì hàm vẽ tương ứng ở đây không còn được gọi.
 */
import { bus } from '../mocks/server/bus'

const decodeHtml = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
// React gắn vào đây: navigate(mã màn hình) và changed() khi dữ liệu đổi
const hooks = { navigate: () => {}, changed: () => {} }

/* ================= DỮ LIỆU CẤU HÌNH (giả lập) ================= */
const CORR_Y = 220;
const ROLE = {op:'Operator', sup:'Supervisor', admin:'Administrator'};
const RTYPE = {
  MED_CART:{name:'Xe thuốc', color:'var(--r-med)', slots:4, slotKg:5, slotL:24, slotDim:'40 × 30 × 20 cm', speed:1.0, payload:20, homeLabel:'Phòng thuốc', homeKind:'CHARGER', desc:'Giao thuốc và chở mẫu xét nghiệm'},
  SUPPLY_CART:{name:'Xe vật tư', color:'var(--r-sup)', slots:3, slotKg:10, slotL:72, slotDim:'60 × 40 × 30 cm', speed:0.7, payload:30, homeLabel:'Kho vật tư', homeKind:'CHARGER', desc:'Giao vật tư y tế'},
  WASTE_CART:{name:'Xe gom rác', color:'var(--r-waste)', slots:0, speed:0.7, payload:40, homeLabel:'Trạm rác', homeKind:'CHARGER', desc:'Gom rác theo lịch, không gom đồ vải bẩn'},
  CLEAN_BOT:{name:'Robot lau hành lang', color:'var(--r-clean)', slots:0, speed:0.5, payload:12, payloadUnit:'L', homeLabel:'Trạm CLEAN cuối hành lang', homeKind:'CLEAN_STATION', desc:'Lau hành lang theo lịch'},
};
const MTYPE = {
  MEDICINE_DELIVERY:{name:'Giao thuốc', robot:'MED_CART', mode:'BATCH', pickupKind:'PHARMACY', pickups:{}, enabled:true, confirmTimeout:180, color:'var(--r-med)', desc:'Từ phòng thuốc tới các khoa'},
  SUPPLY_DELIVERY:{name:'Giao vật tư', robot:'SUPPLY_CART', mode:'BATCH', pickupKind:'STORAGE', pickups:{}, enabled:true, confirmTimeout:300, color:'var(--r-sup)', desc:'Từ kho vật tư tới các khoa'},
  SPECIMEN_TRANSPORT:{name:'Chở mẫu xét nghiệm', robot:'MED_CART', mode:'BATCH', pickupKind:'SPECIMEN', pickups:{}, enabled:true, confirmTimeout:120, color:'var(--r-spec)', desc:'Từ phòng thu mẫu tới phòng xét nghiệm cùng tầng'},
  WASTE_COLLECTION:{name:'Gom rác', robot:'WASTE_CART', mode:'SCHEDULE', pickupKind:null, pickups:{}, enabled:true, color:'var(--r-waste)', desc:'Đi qua mọi điểm gom rác của tầng rồi về trạm rác'},
  CORRIDOR_CLEANING:{name:'Lau hành lang', robot:'CLEAN_BOT', mode:'SCHEDULE', pickupKind:null, pickups:{}, enabled:true, color:'var(--r-clean)', desc:'Đi qua mọi đoạn hành lang của tầng'},
};
/* Danh mục mặt hàng (giả định). Một ngăn = một đơn = một mặt hàng của một khoa.
   cap = số lượng tối đa một ngăn chứa được, chọn theo thể tích hoặc khối lượng (cái nào chạm trước); cap × kg ≤ tải mỗi ngăn của robot. */
const ITEMS0=[
 {code:'TH-PARA',type:'MEDICINE_DELIVERY',name:'Paracetamol 500 mg',unit:'hộp',pack:'hộp 10 vỉ × 10 viên',kg:0.10,cap:30,lim:'Thể tích ngăn'},
 {code:'TH-AMOX',type:'MEDICINE_DELIVERY',name:'Amoxicillin 500 mg',unit:'hộp',pack:'hộp 10 vỉ × 10 viên',kg:0.12,cap:30,lim:'Thể tích ngăn'},
 {code:'TH-CEFT',type:'MEDICINE_DELIVERY',name:'Ceftriaxone 1 g (tiêm)',unit:'lọ',pack:'lọ bột pha tiêm',kg:0.03,cap:60,lim:'Khay chia ô 60 lọ'},
 {code:'TH-NACL',type:'MEDICINE_DELIVERY',name:'NaCl 0,9% 500 ml',unit:'chai',pack:'chai nhựa 500 ml',kg:0.55,cap:8,lim:'Khối lượng (≤ 5 kg/ngăn)'},
 {code:'TH-INSU',type:'MEDICINE_DELIVERY',name:'Insulin bút tiêm',unit:'bút',pack:'bút 3 ml, kèm túi giữ lạnh',kg:0.04,cap:20,lim:'Túi giữ lạnh chiếm chỗ'},
 {code:'TH-NORA',type:'MEDICINE_DELIVERY',name:'Noradrenalin 1 mg/ml',unit:'ống',pack:'ống thuỷ tinh 4 ml',kg:0.01,cap:50,lim:'Khay chống sốc 50 ô'},
 {code:'TH-SALB',type:'MEDICINE_DELIVERY',name:'Salbutamol khí dung',unit:'hộp',pack:'hộp 20 ống 2,5 ml',kg:0.15,cap:20,lim:'Thể tích ngăn'},
 {code:'XN-MAU',type:'SPECIMEN_TRANSPORT',name:'Ống mẫu máu',unit:'ống',pack:'ống 4 ml có nắp',kg:0.01,cap:40,lim:'Giá đỡ 40 lỗ'},
 {code:'XN-KHIMAU',type:'SPECIMEN_TRANSPORT',name:'Ống khí máu (kèm đá)',unit:'ống',pack:'ống trong túi đá',kg:0.15,cap:10,lim:'Hộp giữ lạnh 10 ô'},
 {code:'XN-NTIEU',type:'SPECIMEN_TRANSPORT',name:'Lọ nước tiểu',unit:'lọ',pack:'lọ 60 ml có nắp',kg:0.08,cap:20,lim:'Giá đỡ 20 lỗ'},
 {code:'VT-GANG-S',type:'SUPPLY_DELIVERY',name:'Găng tay khám size S',unit:'hộp',pack:'hộp 100 chiếc',kg:0.55,cap:15,lim:'Thể tích ngăn'},
 {code:'VT-GANG-M',type:'SUPPLY_DELIVERY',name:'Găng tay khám size M',unit:'hộp',pack:'hộp 100 chiếc',kg:0.55,cap:15,lim:'Thể tích ngăn'},
 {code:'VT-GAC',type:'SUPPLY_DELIVERY',name:'Gạc vô khuẩn 10 × 10 cm',unit:'gói',pack:'gói 10 miếng',kg:0.05,cap:80,lim:'Thể tích ngăn'},
 {code:'VT-BOM5',type:'SUPPLY_DELIVERY',name:'Bơm tiêm 5 ml',unit:'hộp',pack:'hộp 100 cái',kg:0.9,cap:10,lim:'Khối lượng (≤ 10 kg/ngăn)'},
 {code:'VT-TBANG',type:'SUPPLY_DELIVERY',name:'Bộ dụng cụ thay băng',unit:'bộ',pack:'bộ tiệt khuẩn đóng túi',kg:0.4,cap:20,lim:'Thể tích ngăn'},
 {code:'VT-KTRANG',type:'SUPPLY_DELIVERY',name:'Khẩu trang y tế',unit:'hộp',pack:'hộp 50 cái',kg:0.25,cap:24,lim:'Thể tích ngăn'},
];
const QMAX=600; // số lượng tối đa một dòng của file
const itemOf=c=>S.items.find(i=>i.code===String(c||'').trim().toUpperCase());
function splitQty(q,cap){const out=[];while(q>0){out.push(Math.min(cap,q));q-=cap}return out} // ngăn đầy trước, ngăn cuối chứa phần lẻ
const tKg=t=>t&&t.kg!=null?t.kg:({MEDICINE_DELIVERY:2,SUPPLY_DELIVERY:6,SPECIMEN_TRANSPORT:0.5}[t&&t.type]||0);
const fkg=v=>(Math.round((+v||0)*100)/100).toLocaleString('vi-VN',{maximumFractionDigits:2})+' kg';
const tItem=t=>{if(!t||!t.item)return '';const it=itemOf(t.item);return `${it?it.name:t.item} × ${t.qty} ${t.unit||''}`.trim()};
const MORDER = ['MEDICINE_DELIVERY','SUPPLY_DELIVERY','WASTE_COLLECTION','CORRIDOR_CLEANING','SPECIMEN_TRANSPORT']; // thứ tự màu cố định trong biểu đồ (đã kiểm định)
const LKIND = {PHARMACY:'Phòng thuốc (điểm lấy thuốc)', STORAGE:'Kho vật tư (điểm lấy vật tư)', SPECIMEN:'Phòng thu mẫu (điểm lấy mẫu xét nghiệm)', DEPT:'Khoa / phòng nhận', WASTE_STATION:'Trạm rác', WASTE_POINT:'Điểm gom rác', CHARGER:'Trạm sạc', CLEAN_STATION:'Trạm CLEAN (sạc)', CORRIDOR:'Đoạn hành lang'};
const ROOM_KINDS = ['PHARMACY','STORAGE','SPECIMEN','DEPT','WASTE_STATION'];
const POINT_KINDS = ['CHARGER','CLEAN_STATION','WASTE_POINT','CORRIDOR'];
const batchTypes = () => Object.keys(MTYPE).filter(k=>MTYPE[k].mode==='BATCH'&&MTYPE[k].enabled);
const schedTypes = () => Object.keys(MTYPE).filter(k=>MTYPE[k].mode==='SCHEDULE'&&MTYPE[k].enabled);
const PRI = {NORMAL:'Thường', HIGH:'Cao', URGENT:'Khẩn'};

function room(code,name,floor,kind,row,slot){const x=40+slot*160,top=row==='T';return {code,name,floor,kind,rx:x,ry:top?30:250,rw:140,rh:160,x:x+70,y:top?182:258}}
function pt(code,name,floor,kind,x,y){return {code,name,floor,kind,x,y}}
const LOCS = [
  room('F2-PHARM','Phòng thuốc','F2','PHARMACY','T',0), room('F2-WARD-A','Khoa Nội A','F2','DEPT','T',1),
  room('F2-WARD-B','Khoa Nội B','F2','DEPT','T',2), room('F2-PEDS','Khoa Nhi','F2','DEPT','T',3),
  room('F2-ICU','Hồi sức tích cực','F2','DEPT','T',4), room('F2-CARD','Khoa Tim mạch','F2','DEPT','T',5),
  room('F2-STORE','Kho vật tư','F2','STORAGE','B',0), room('F2-BLOOD','Phòng lấy máu','F2','SPECIMEN','B',1),
  room('F2-LAB','Phòng xét nghiệm','F2','DEPT','B',2), room('F2-SURG','Khoa Ngoại tổng hợp','F2','DEPT','B',3),
  room('F2-RESP','Khoa Hô hấp','F2','DEPT','B',4), room('F2-WASTE','Trạm rác','F2','WASTE_STATION','B',5),
  pt('F2-CS-PH','Sạc · Phòng thuốc','F2','CHARGER',110,110), pt('F2-CS-ST','Sạc · Kho vật tư','F2','CHARGER',110,330),
  pt('F2-CS-WS','Sạc · Trạm rác','F2','CHARGER',910,330), pt('F2-CLEAN','Trạm CLEAN cuối hành lang','F2','CLEAN_STATION',968,220),
  pt('F2-WP-1','Rác · Nội A','F2','WASTE_POINT',298,182), pt('F2-WP-2','Rác · Nội B','F2','WASTE_POINT',458,182),
  pt('F2-WP-3','Rác · Nhi','F2','WASTE_POINT',618,182), pt('F2-WP-4','Rác · Hồi sức','F2','WASTE_POINT',778,182),
  pt('F2-WP-5','Rác · Ngoại','F2','WASTE_POINT',618,258),
  pt('F2-COR-1','Hành lang đoạn 1','F2','CORRIDOR',60,220), pt('F2-COR-2','Hành lang đoạn 2','F2','CORRIDOR',340,220),
  pt('F2-COR-3','Hành lang đoạn 3','F2','CORRIDOR',660,220), pt('F2-COR-4','Hành lang đoạn 4','F2','CORRIDOR',930,220),

  room('F3-SURG-A','Khoa Ngoại A','F3','DEPT','T',0), room('F3-SURG-B','Khoa Ngoại B','F3','DEPT','T',1),
  room('F3-PHARM','Phòng thuốc','F3','PHARMACY','T',2), room('F3-OBS','Khoa Sản','F3','DEPT','T',3),
  room('F3-ENT','Tai Mũi Họng','F3','DEPT','T',4), room('F3-ORTHO','Chấn thương chỉnh hình','F3','DEPT','T',5),
  room('F3-OR','Phòng mổ','F3','DEPT','B',0), room('F3-RECOV','Phòng hồi tỉnh','F3','DEPT','B',1),
  room('F3-STORE','Kho vật tư','F3','STORAGE','B',2), room('F3-ENDO','Phòng nội soi','F3','DEPT','B',3),
  room('F3-XRAY','Chẩn đoán hình ảnh','F3','DEPT','B',4), room('F3-WASTE','Trạm rác','F3','WASTE_STATION','B',5),
  pt('F3-CS-PH','Sạc · Phòng thuốc','F3','CHARGER',430,110), pt('F3-CS-ST','Sạc · Kho vật tư','F3','CHARGER',430,330),
  pt('F3-CS-WS','Sạc · Trạm rác','F3','CHARGER',910,330), pt('F3-CLEAN','Trạm CLEAN đầu hành lang','F3','CLEAN_STATION',32,220),
  pt('F3-WP-1','Rác · Ngoại A','F3','WASTE_POINT',138,182), pt('F3-WP-2','Rác · Ngoại B','F3','WASTE_POINT',298,182),
  pt('F3-WP-3','Rác · Sản','F3','WASTE_POINT',618,182), pt('F3-WP-4','Rác · CTCH','F3','WASTE_POINT',938,182),
  pt('F3-WP-5','Rác · Phòng mổ','F3','WASTE_POINT',138,258),
  pt('F3-COR-1','Hành lang đoạn 1','F3','CORRIDOR',70,220), pt('F3-COR-2','Hành lang đoạn 2','F3','CORRIDOR',380,220),
  pt('F3-COR-3','Hành lang đoạn 3','F3','CORRIDOR',690,220), pt('F3-COR-4','Hành lang đoạn 4','F3','CORRIDOR',950,220),
];
const PORTS={'F2-CS-PH':2,'F2-CS-ST':1,'F2-CS-WS':1,'F2-CLEAN':1,'F3-CS-PH':2,'F3-CS-ST':1,'F3-CS-WS':1,'F3-CLEAN':1};
LOCS.forEach(l=>{if(l.kind==='CHARGER'||l.kind==='CLEAN_STATION')l.ports=PORTS[l.code]||1});
const loc = c => S.locs.find(l=>l.code===c);
/* Trạm sạc (ChargingStation): số cổng cố định; robot nào đang sạc trạm nào suy ra từ trạng thái robot */
const isStation=l=>!!l&&(l.kind==='CHARGER'||l.kind==='CLEAN_STATION');
const stPorts=l=>Math.max(1,Math.round(l.ports||1));
const chargingAt=code=>S.robots.filter(r=>r.state==='charging'&&r.station===code);
const enRouteTo=(code,ex)=>S.robots.filter(r=>r!==ex&&r.goCharge&&r.state==='returning'&&r.target===code);
const stFree=(l,ex)=>stPorts(l)-chargingAt(l.code).filter(r=>r!==ex).length-enRouteTo(l.code,ex).length;
const stOkFor=(l,r)=>isStation(l)&&l.floor===r.floor&&((r.type==='CLEAN_BOT')===(l.kind==='CLEAN_STATION'));
function stationFor(r){const home=loc(r.home);if(home&&stOkFor(home,r)&&stFree(home,r)>0)return home;
  return S.locs.filter(l=>stOkFor(l,r)&&stFree(l,r)>0).sort((a,b)=>Math.hypot(a.x-r.x,a.y-r.y)-Math.hypot(b.x-r.x,b.y-r.y))[0]||null}

/* ================= TRẠNG THÁI ================= */
const S = {
  role:null, user:null, route:'login', floor:'F2', speed:10, showCodes:true, simT:9*3600+12*60,
  locs:LOCS.map(l=>({...l})),
  floors:[{code:'F2',name:'Tầng 2 — Khối Nội',desc:'Nội tổng hợp, Nhi, Hồi sức, Tim mạch',bg:null},{code:'F3',name:'Tầng 3 — Khối Ngoại',desc:'Ngoại, Sản, Tai Mũi Họng, Chấn thương chỉnh hình',bg:null}],
  config:{stopProd:60, lowBat:20, schedWait:15, timeout:5, levels:{NORMAL:10,HIGH:30,URGENT:60}, w:{NORMAL:1,HIGH:3,URGENT:6}, beta:0.005},
  users:[
    {u:'Operator1',pw:'operator123!@',name:'Trần Thị Mai',role:'op',floor:'F2',active:true,last:'07:25 hôm nay'},{u:'Operator2',pw:'operator123!@',name:'Phạm Văn Khoa',role:'op',floor:'F3',active:true,last:'Hôm qua 17:42'},
    {u:'Supervisor1',pw:'supervisor123!@',name:'Lê Văn Hùng',role:'sup',active:true,last:'08:20 hôm nay'},{u:'Admin12345',pw:'admin123!@',fixed:true,name:'Nguyễn Quốc Bảo',role:'admin',active:true,last:'08:38 hôm nay'},
    {u:'Operator3',pw:'operator123!@',name:'Đỗ Thị Lan',role:'op',floor:'F2',active:false,last:'10/10 15:05'}],
  robots:[], tasks:[], trips:[], incidents:[], logs:[], batches:[], schedules:[], retired:[],
  importRows:null, plan:null, aiDown:false, qFilter:'all', selRobot:null, selInc:null, placing:false, histOpen:null,
  manual:{floor:'F2',dest:'F2-WARD-A',item:'TH-PARA',qty:'40',pri:'NORMAL',deadline:'',note:''},
  perf:{floor:'all'}, rng:7, logQ:{who:'all',act:'all',q:''}, userQ:'all', hold:false, holdT:0,
};
Object.assign(S,{newM:{type:'MEDICINE_DELIVERY',item:'TH-NACL',qty:'20',dest:'F2-ICU',pri:'NORMAL',dl:'',note:''},newTab:'imp',imp:null,imports:[],hf:'all',incF:'open',simMiss:true,items:ITEMS0.map(x=>({...x})),sim:{robot:'',scn:'B2',type:'OBSTACLE',outcome:'ok',noSpare:false},freeze:true,freezeAuto:true,files:[],events:[],mqtt:[],showGraph:false,guideOn:true,guide:{},importFile:null,mqttState:false});
let seqTask=111, seqTrip=7, seqInc=3, seqBatch=4, seqReq=31, seqImp=3;
const nextTrip=()=>'CH-'+String(seqTrip++).padStart(2,'0');
function newStat(){return {dist:0,tMove:0,tStop:0,tIdle:0,tCharge:0,tFault:0,tMaint:0,tSusp:0,batUsed:0,charges:0}}
function addRobot(id,type,floor,home,battery,note){const h=loc(home);S.robots.push({id,type,floor,home,slots:RTYPE[type].slots,battery,x:h.x,y:h.y,state:'idle',connected:true,lastSeen:S.simT,tripId:null,wp:[],stopLeft:0,goCharge:false,speedNow:0,suspended:false,note:note||'',since:S.simT,stat:newStat(),station:null,chgWait:false,await:null,target:null})}
addRobot('MED-01','MED_CART','F2','F2-CS-PH',86); addRobot('MED-02','MED_CART','F2','F2-CS-PH',64);
addRobot('SUP-01','SUPPLY_CART','F2','F2-CS-ST',91); addRobot('WASTE-01','WASTE_CART','F2','F2-CS-WS',77);
addRobot('CLEAN-01','CLEAN_BOT','F2','F2-CLEAN',58);
addRobot('MED-03','MED_CART','F3','F3-CS-PH',93); addRobot('SUP-02','SUPPLY_CART','F3','F3-CS-ST',72);
addRobot('WASTE-02','WASTE_CART','F3','F3-CS-WS',81); addRobot('CLEAN-02','CLEAN_BOT','F3','F3-CLEAN',49);
{const c2=S.robots.find(x=>x.id==='CLEAN-02');c2.state='charging';c2.goCharge=true;c2.station='F3-CLEAN'}
placeHome();

// dữ liệu đã có từ sáng: nhiệm vụ, chuyến, lô, sự cố, nhật ký và thống kê robot đều khớp nhau
const DAY0 = 6*3600; // thống kê trong ngày tính từ 06:00
function seedStat(id,o){const r=S.robots.find(x=>x.id===id),st=r.stat,el=S.simT-DAY0;st.dist=o.dist||0;st.tMove=st.dist/RTYPE[r.type].speed;st.tStop=o.stop||0;st.tFault=o.fault||0;st.tCharge=o.charge||0;st.tMaint=o.maint||0;st.charges=o.charges||0;st.batUsed=st.dist*0.01;
  st.tIdle=Math.max(0,el-st.tMove-st.tStop-st.tFault-st.tCharge-st.tMaint)}
(function seed(){
  const done=(id,type,floor,dest,pri,robotId,t0,t1,batch,dl)=>S.tasks.push({id,batchId:batch,type,floor,dest,priority:pri,deadline:dl||'',note:'',status:'completed',createdT:t0,relT:batch==='L-001'?27060:29760,doneT:t1,robotId,requeued:false});
  const trp=(id,robotId,kind,batchId,start,end,taskIds)=>S.trips.push({id,robotId,kind,stops:[],idx:0,status:'done',batchId,start,end,taskIds});
  S.tasks.push({id:'NV-0099',batchId:'LD-01',type:'WASTE_COLLECTION',floor:'F2',dest:'F2-WASTE',priority:'NORMAL',deadline:'',note:'Từ lịch LD-01',status:'completed',createdT:25200,relT:25200,doneT:26340,robotId:'WASTE-01',requeued:false});
  trp('CH-06','WASTE-01','WASTE','LD-01',25200,26340,['NV-0099']);
  done('NV-0101','MEDICINE_DELIVERY','F2','F2-WARD-A','NORMAL','MED-01',27000,27720,'L-001','');
  done('NV-0102','MEDICINE_DELIVERY','F2','F2-PEDS','HIGH','MED-01',27000,28260,'L-001','07:55');
  done('NV-0103','MEDICINE_DELIVERY','F2','F2-ICU','URGENT','MED-02',27000,27480,'L-001','07:45');
  done('NV-0104','SUPPLY_DELIVERY','F2','F2-SURG','NORMAL','SUP-01',27000,28100,'L-001','');
  done('NV-0105','SUPPLY_DELIVERY','F2','F2-RESP','NORMAL','SUP-01',27000,28300,'L-001','07:50');
  done('NV-0106','MEDICINE_DELIVERY','F3','F3-OBS','NORMAL','MED-03',29700,30500,'L-002','');
  done('NV-0107','MEDICINE_DELIVERY','F3','F3-SURG-A','HIGH','MED-03',29700,30300,'L-002','08:30');
  done('NV-0108','SUPPLY_DELIVERY','F3','F3-OR','HIGH','SUP-02',29700,30600,'L-002','08:45');
  S.tasks.push({id:'NV-0109',batchId:'L-002',type:'SUPPLY_DELIVERY',floor:'F3',dest:'F3-ENDO',priority:'NORMAL',deadline:'',note:'',status:'failed',failReason:'Giao không thành công: quá 5:00 khoa không lấy hàng, cảm biến ngăn 2 vẫn báo còn hàng',createdT:29700,relT:29760,doneT:31000,robotId:'SUP-02',requeued:false});
  trp('CH-01','MED-01','DELIVERY','L-001',27060,28260,['NV-0101','NV-0102']);
  trp('CH-02','MED-02','DELIVERY','L-001',27060,27480,['NV-0103']);
  trp('CH-03','SUP-01','DELIVERY','L-001',27060,28300,['NV-0104','NV-0105']);
  trp('CH-04','MED-03','DELIVERY','L-002',29760,30500,['NV-0106','NV-0107']);
  trp('CH-05','SUP-02','DELIVERY','L-002',29760,31000,['NV-0108','NV-0109']);
  S.batches.push({id:'L-001',time:27060,by:'Trần Thị Mai',tasks:5,trips:3,source:'AI',adjust:0,aiDist:212,simpleDist:286,result:'5/5 hoàn thành',tripIds:['CH-01','CH-02','CH-03']});
  S.batches.push({id:'L-002',time:29760,by:'Trần Thị Mai',tasks:4,trips:2,source:'AI',adjust:1,aiDist:164,simpleDist:198,result:'3/4 hoàn thành · 1 không thành công',tripIds:['CH-04','CH-05']});
  S.imports.push({id:'NH-001',file:'nhu-cau-dot-7h20.xlsx',by:'Trần Thị Mai',t:26880,total:5,ok:5,bad:0,gen:5},{id:'NH-002',file:'nhu-cau-dot-8h10.xlsx',by:'Trần Thị Mai',t:29640,total:4,ok:4,bad:0,gen:4});
  S.incidents.push({id:'SC-001',robotId:'SUP-02',type:'LOW_BATTERY',time:29400,status:'resolved',remaining:[],proposal:{action:'CHARGE'},resolution:'Đã gửi đi sạc (Operator chấp nhận đề xuất)',by:'Trần Thị Mai',resolvedT:29460});
  S.incidents.push({id:'SC-002',robotId:'MED-01',type:'DISCONNECTED',time:28010,status:'resolved',remaining:['NV-0102'],proposal:{action:'REASSIGN',target:'MED-02'},resolution:'Robot kết nối lại sau 7 s, tiếp tục chuyến',by:'Hệ thống',resolvedT:28017});
  S.tasks.find(t=>t.id==='NV-0102').incId='SC-002'; // đơn này nằm trong chuyến bị gián đoạn
  const fill=(id,code,qty,slot)=>{const t=S.tasks.find(x=>x.id===id),it=itemOf(code);t.item=code;t.qty=qty;t.unit=it.unit;t.kg=+(qty*it.kg).toFixed(3);t.slot=slot;t.note=`${it.name} × ${qty} ${it.unit}`;t.req='YC-00'+id.slice(-2)};
  fill('NV-0101','TH-PARA',20,1);fill('NV-0102','TH-AMOX',15,2);fill('NV-0103','TH-NORA',20,1);fill('NV-0104','VT-TBANG',10,1);fill('NV-0105','VT-GAC',40,2);
  fill('NV-0106','TH-NACL',8,1);fill('NV-0107','TH-CEFT',30,2);fill('NV-0108','VT-TBANG',15,1);fill('NV-0109','VT-GANG-M',11,2);
  S.tasks.forEach(t=>{if(t.status==='completed'&&MTYPE[t.type]&&MTYPE[t.type].mode==='BATCH'){t.arrivedT=t.doneT;t.confirm={mode:'sensor',t:t.doneT+25,wait:25,timeout:MTYPE[t.type].confirmTimeout,kg:tKg(t)}}});
  {const t=S.tasks.find(x=>x.id==='NV-0109');t.deliveryFail=true;t.onboard=false;t.failCount=1;t.fails=[{t:31000,reason:'Người nhận vắng',robot:t.robotId,relT:t.relT,arrT:30700,retT:31300}];t.failReason='Người nhận vắng: chờ 5:00 mà cảm biến ngăn 2 vẫn báo còn hàng';t.arrivedT=30700;t.returnedT=31300;t.confirm={mode:'timeout',t:31000,wait:300,timeout:300,kg:tKg(t)}}
  S.schedules.push({id:'LD-01',type:'WASTE_COLLECTION',floor:'F2',time:'07:00',rec:'Hằng ngày',on:true,last:'07:00 hôm nay · xong'});
  S.schedules.push({id:'LD-02',type:'WASTE_COLLECTION',floor:'F2',time:'14:00',rec:'Hằng ngày',on:true,last:'—'});
  S.schedules.push({id:'LD-03',type:'CORRIDOR_CLEANING',floor:'F2',time:'09:12',rec:'Hằng ngày',on:true,last:'—'});
  S.schedules.push({id:'LD-04',type:'WASTE_COLLECTION',floor:'F3',time:'09:20',rec:'Hằng ngày',on:true,last:'—'});
  S.schedules.push({id:'LD-05',type:'CORRIDOR_CLEANING',floor:'F3',time:'20:00',rec:'Hằng tuần · T2, T5',on:true,last:'—'});
  [['06:55','Hệ thống','Khởi động','Máy chủ RMMS và MQTT broker sẵn sàng'],['07:00','Hệ thống','Chạy lịch định kỳ','LD-01 · WASTE-01 · 6 điểm'],
   ['07:30','Trần Thị Mai','Nhập lô','L-001 · 5 dòng hợp lệ → 5 đơn'],['07:31','Trần Thị Mai','Phát lệnh','L-001 · 3 chuyến'],
   ['07:46','Hệ thống','Sự cố','SC-002 MED-01 mất kết nối'],['07:46','Hệ thống','Đóng sự cố','SC-002 robot kết nối lại'],
   ['08:10','Trần Thị Mai','Xử lý sự cố','SC-001 gửi SUP-02 đi sạc'],['08:15','Trần Thị Mai','Nhập lô','L-002 · 4 dòng hợp lệ → 4 đơn'],['08:39','Hệ thống','Giao không thành công','NV-0109 · Khoa Nội soi · ngăn 2 vẫn còn hàng sau 300 s'],
   ['08:16','Trần Thị Mai','Chỉnh kế hoạch','L-002 · đổi ưu tiên NV-0108 → Cao'],['08:16','Trần Thị Mai','Phát lệnh','L-002 · 2 chuyến'],
   ['08:20','Lê Văn Hùng','Đăng nhập','Supervisor1'],['08:38','Nguyễn Quốc Bảo','Đăng nhập','Admin12345'],
   ['08:40','Nguyễn Quốc Bảo','Sửa cấu hình','Ngưỡng pin thấp 25% → 20%'],
   ['09:10','Trần Thị Mai','Nhập lô','L-003 · 1 dòng hợp lệ'],['09:12','Trần Thị Mai','Phát lệnh','L-003 · 1 chuyến']].forEach(r=>S.logs.push({t:r[0],who:r[1],act:r[2],obj:r[3]}));
  // thống kê robot từ 06:00 (quãng đường khớp với kế hoạch từng lô; thời gian dừng gồm cả lúc chờ nhân viên nhận hàng)
  seedStat('MED-01',{dist:78,stop:240,fault:7,charge:540,charges:1});
  seedStat('MED-02',{dist:54,stop:150,charge:420,charges:1});
  seedStat('SUP-01',{dist:80,stop:240,charge:360,charges:1});
  seedStat('WASTE-01',{dist:176,stop:300,charge:300,charges:1});
  seedStat('MED-03',{dist:88,stop:240,charge:480,charges:1});
  seedStat('SUP-02',{dist:76,stop:180,charge:600,charges:1});
  seedStat('CLEAN-01',{});seedStat('WASTE-02',{});seedStat('CLEAN-02',{charge:240,charges:1});
})();

/* ================= TIỆN ÍCH ================= */
const esc = s => String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hhmm = t => {t=Math.floor(t);const h=Math.floor(t/3600)%24,m=Math.floor(t%3600/60);return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')};
const hhmmss = t => hhmm(t)+':'+String(Math.floor(t)%60).padStart(2,'0');
const toSec = s => {const m=/^(\d{1,2}):(\d{2})$/.exec(s||'');return m?(+m[1])*3600+(+m[2])*60:null};
const robot = id => S.robots.find(r=>r.id===id);
const task = id => S.tasks.find(t=>t.id===id);
const trip = id => S.trips.find(t=>t.id===id);
const can = () => S.role==='op';
function log(act,obj,who){S.logs.push({t:hhmm(S.simT),who:who||(S.user?S.user.name:'Hệ thống'),act,obj})}
function toast(msg,kind,go){bus.emit('toast',{message:decodeHtml(msg),kind:kind||'',go:go||null})}
const rtChip = type => `<span class="rt"><i style="background:${RTYPE[type].color}"></i>${type}</span>`;
const priChip = p => `<span class="chip plain pri-${p}">${PRI[p]}</span>`;
const locName = c => {const l=loc(c);return l?l.name:c};
function batBar(b){return `<div class="bar" title="${Math.round(b)}%"><i class="${b<S.config.lowBat?'low':b<40?'mid':''}" style="width:${Math.max(2,b)}%"></i><u style="left:${S.config.lowBat}%" title="Ngưỡng pin thấp ${S.config.lowBat}%"></u></div>`}
const RSTATE = {idle:['Sẵn sàng','ok'],moving:['Đang chạy','acc'],stopped:['Dừng tại điểm','acc'],returning:['Về trạm','acc'],charging:['Đang sạc','warn'],offline:['Mất kết nối','crit'],fault:['Báo lỗi','crit'],maintenance:['Bảo trì',''],waiting:['Chờ kết nối','warn'],suspended:['Tạm ngưng','pause']};
const rsChip = r => {const s=r.connected?r.state:'offline';const [t,k]=RSTATE[s];return `<span class="chip ${k}">${t}</span>`+(r.await&&r.state==='stopped'?' <span class="chip warn plain">chờ khoa lấy hàng</span>':'')+(r.chgWait&&r.state==='idle'?' <span class="chip warn plain">chờ cổng sạc</span>':'')+(r.suspended&&s!=='suspended'?` <span class="chip pause plain" title="Sẽ tạm ngưng sau khi về trạm">sắp tạm ngưng</span>`:'')};
const TSTATE = {cancelled:['Đã huỷ',''],pending:['Chờ điều phối',''],assigned:['Đã giao robot','acc'],in_progress:['Đang giao','acc'],completed:['Hoàn thành','ok'],failed:['Thất bại','crit'],waiting_robot:['Chờ robot rảnh','warn']};
const tsChip = t => {const [x,k,c]=mst(t);let h=`<span class="chip ${k}" title="${c}${t.failReason?' · '+esc(t.failReason):''}">${x}</span>`;
  if(t.status==='in_progress'&&t.awaitConfirm)h=`<span class="chip warn" title="Robot đã tới khoa và mở ngăn, chờ cảm biến báo hàng đã được lấy ra">Chờ khoa lấy hàng</span>`;
  if(t.status==='in_progress'&&t.humanBy)h=`<span class="chip acc">${esc(t.humanBy)} đang giao tay</span>`;if(t.misTaken&&t.status==='in_progress'&&!t.humanBy)h+=' <span class="chip warn plain">bị lấy nhầm ở khoa khác</span>';
  if(t.status==='failed'&&t.onboard)h+=' <span class="chip warn plain">hàng còn trên robot</span>';return h};
const INC = {DISCONNECTED:'Mất kết nối',FAULT:'Robot báo lỗi',LOW_BATTERY:'Pin chạm ngưỡng',AI_DOWN:'AI dispatcher không phản hồi',SCHEDULE_LATE:'Lịch định kỳ quá hạn chờ',OBSTACLE:'Vật cản trên đường',CONGESTION:'Đường đông / tắc',WRONG_WAY:'Robot đi sai hướng',NOT_RECEIVED:'Khoa chưa lấy hàng (người nhận vắng)',WRONG_SLOT:'Lấy nhầm ngăn của điểm khác',PICKUP_SHORT:'Điểm lấy chưa xếp đủ hàng',NO_ROUTE:'Không còn đường đi',MEET:'Hai robot gặp nhau trên một đoạn',BROKER_DOWN:'MQTT broker ngừng chạy'};
const SEV={crit:'Nghiêm trọng',warn:'Cảnh báo',info:'Thông tin'};
const INC_SEV={DISCONNECTED:'crit',FAULT:'crit',LOW_BATTERY:'warn',OBSTACLE:'warn',CONGESTION:'warn',WRONG_WAY:'warn',AI_DOWN:'warn',SCHEDULE_LATE:'info',NOT_RECEIVED:'warn',WRONG_SLOT:'warn',PICKUP_SHORT:'warn',NO_ROUTE:'crit',MEET:'info',BROKER_DOWN:'crit'};

/* ================= ĐỊNH DẠNG ================= */
const fnum=(n,d=0)=>n==null||isNaN(n)?'—':Number(n).toLocaleString('vi-VN',{minimumFractionDigits:d,maximumFractionDigits:d});
const pctS=v=>v==null?'—':Math.round(v*100)+'%';
const minS=s=>s==null?'—':s<90?Math.round(s)+' giây':fnum(s/60,1)+' phút';
const durS=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h} giờ ${m} phút`:m?`${m} phút`:`${s} giây`};
const fmtK=v=>v>=1000?(v/1000).toLocaleString('vi-VN',{maximumFractionDigits:1})+'K':String(v);
const rname = id => {const r=robot(id);return r?r.id:(S.retired.find(x=>x.id===id)?id+' (đã gỡ)':id)};
const rlink = id => robot(id)?`<a href="#" class="nw" data-act="robot" data-id="${id}">${id}</a>`:`<span class="muted">${esc(rname(id))}</span>`;

/* ================= THỐNG KÊ (một nguồn dữ liệu cho mọi trang) ================= */
const PERF_W={done:.4,ontime:.25,avail:.35};          // trọng số điểm hiệu suất
const GOAL={done:.95,ontime:.9,avail:.95};            // mục tiêu hiển thị cạnh chỉ số
const dlSec=t=>t.deadline?toSec(t.deadline):null;
function isLate(t){const d=dlSec(t);if(d===null||t.status==='cancelled')return false;const lim=d+60;if(t.status==='completed')return t.doneT>=lim;if(t.status==='failed')return false;if(t.arrivedT!=null)return t.arrivedT>=lim;return S.simT>=lim}
function mkScore(done,failed,ontime,avail){const p=[];if(done+failed>0){p.push([done/(done+failed),PERF_W.done]);if(ontime!=null)p.push([ontime,PERF_W.ontime]);if(avail!=null)p.push([avail,PERF_W.avail])}
  if(!p.length)return null;const w=p.reduce((a,x)=>a+x[1],0);return Math.round(p.reduce((a,x)=>a+x[0]*x[1],0)/w*100)}
function rating(sc){if(sc==null)return ['Chưa có dữ liệu','','—'];if(sc>=90)return ['Tốt','ok','✓'];if(sc>=75)return ['Ổn định','acc','●'];if(sc>=60)return ['Cần theo dõi','warn','▲'];return ['Kém','crit','✕']}
const ratingChip=sc=>{const [t,k,ic]=rating(sc);return `<span class="chip plain ${k}">${ic} ${t}</span>`};
function robotStats(r){
  const st=r.stat,ts=S.tasks.filter(t=>t.robotId===r.id);
  const done=ts.filter(t=>t.status==='completed'),failed=ts.filter(t=>t.status==='failed'),active=ts.filter(t=>t.status==='assigned'||t.status==='in_progress');
  const dl=done.filter(t=>dlSec(t)!==null),late=dl.filter(isLate);
  const trips=S.trips.filter(t=>t.robotId===r.id),td=trips.filter(t=>t.status==='done'&&t.end!=null);
  const incs=S.incidents.filter(i=>i.robotId===r.id);
  const obs=st.tMove+st.tStop+st.tIdle+st.tCharge+st.tFault+st.tMaint;
  const o={done:done.length,failed:failed.length,active:active.length,dlN:dl.length,lateN:late.length,
    completion:done.length+failed.length?done.length/(done.length+failed.length):null,
    ontime:dl.length?1-late.length/dl.length:null,
    trips:td.length,cut:trips.filter(t=>t.status==='transferred').length,
    avgTrip:td.length?td.reduce((a,t)=>a+(t.end-t.start),0)/td.length:null,
    dist:st.dist,incs:incs.length,incsOpen:incs.filter(i=>i.status==='open').length,
    obs,util:obs?(st.tMove+st.tStop)/obs:null,avail:obs?1-(st.tFault+st.tMaint)/obs:null,
    mix:{work:st.tMove+st.tStop,charge:st.tCharge,idle:st.tIdle,maint:st.tMaint,fault:st.tFault,susp:st.tSusp},
    batUsed:st.batUsed,charges:st.charges,tasks:ts};
  o.score=mkScore(o.done,o.failed,o.ontime,o.avail);return o}
function fleetStats(pred){
  const rs=S.robots.filter(pred||(()=>true)).map(r=>({r,s:robotStats(r)}));const sum=f=>rs.reduce((a,x)=>a+f(x),0);
  const done=sum(x=>x.s.done),failed=sum(x=>x.s.failed),dlN=sum(x=>x.s.dlN),lateN=sum(x=>x.s.lateN);
  const obs=sum(x=>x.s.obs),bad=sum(x=>x.r.stat.tFault+x.r.stat.tMaint),scored=rs.filter(x=>x.s.score!=null);
  const mix={};rs.forEach(x=>Object.keys(x.s.mix).forEach(k=>mix[k]=(mix[k]||0)+x.s.mix[k]));
  return {rs,done,failed,dlN,lateN,completion:done+failed?done/(done+failed):null,ontime:dlN?1-lateN/dlN:null,avail:obs?1-bad/obs:null,
    util:obs?sum(x=>x.r.stat.tMove+x.r.stat.tStop)/obs:null,dist:sum(x=>x.s.dist),incs:sum(x=>x.s.incs),trips:sum(x=>x.s.trips),
    score:scored.length?Math.round(scored.reduce((a,x)=>a+x.s.score,0)/scored.length):null,scoredN:scored.length,mix}}
function todayStats(){
  const T=S.tasks,done=T.filter(t=>t.status==='completed'),failed=T.filter(t=>t.status==='failed');
  const queue=T.filter(t=>t.status==='pending'||t.status==='waiting_robot'),run=T.filter(t=>t.status==='assigned'||t.status==='in_progress');
  const dl=done.filter(t=>dlSec(t)!==null),late=dl.filter(isLate);
  const deliv=T.filter(t=>MTYPE[t.type]&&MTYPE[t.type].mode==='BATCH'),delivDone=deliv.filter(t=>t.status==='completed');
  const avg=delivDone.length?delivDone.reduce((a,t)=>a+(t.doneT-t.createdT),0)/delivDone.length:null;
  const overdue=T.filter(t=>t.status!=='completed'&&t.status!=='failed'&&t.status!=='cancelled'&&isLate(t));
  const byType={};MORDER.forEach(k=>byType[k]={done:0,run:0,queue:0,failed:0});
  T.forEach(t=>{const b=byType[t.type];if(!b)return;if(t.status==='completed')b.done++;else if(t.status==='failed')b.failed++;else if(t.status==='cancelled'){}else if(t.status==='pending'||t.status==='waiting_robot')b.queue++;else b.run++});
  const h0=Math.floor(DAY0/3600),h1=Math.min(23,Math.max(12,Math.floor(S.simT/3600)));const byHour=[];
  for(let h=h0;h<=h1;h++){const row={h,v:{}};MORDER.forEach(k=>row.v[k]=0);done.forEach(t=>{if(Math.floor(t.doneT/3600)===h&&row.v[t.type]!=null)row.v[t.type]++});byHour.push(row)}
  return {total:T.length,done:done.length,failed:failed.length,queue,run,dlN:dl.length,lateN:late.length,ontime:dl.length?1-late.length/dl.length:null,avg,overdue,deliv:deliv.length,byType,byHour,nowH:Math.floor(S.simT/3600)}}
/* ---- Nguyên nhân trễ: suy ra từ chính dữ liệu nhiệm vụ (relT, waitedRobot, incId) ---- */
const LATE_CAUSE={INCIDENT:'Sự cố robot',WAIT_ROBOT:'Chờ robot rảnh',WAIT_PLAN:'Chờ phát lệnh',TRANSIT:'Đường giao dài, nhiều điểm dừng'};
const LATE_HINT={INCIDENT:'chuyến bị gián đoạn bởi sự cố',WAIT_ROBOT:'không có robot đúng loại rảnh để vào kế hoạch',WAIT_PLAN:'từ lúc nhập đến lúc phát lệnh lâu hơn thời gian giao',TRANSIT:'đã phát lệnh kịp nhưng chuyến chạy lâu'};
const LC_ORDER=['INCIDENT','WAIT_ROBOT','WAIT_PLAN','TRANSIT'];
function lateCause(t){if(t.incId)return 'INCIDENT';if(t.waitedRobot)return 'WAIT_ROBOT';if(t.relT==null&&t.status!=='completed'&&t.status!=='failed')return 'WAIT_PLAN';
  const rel=t.relT==null?t.createdT:t.relT,end=t.doneT==null?S.simT:t.doneT;return rel-t.createdT>end-rel?'WAIT_PLAN':'TRANSIT'}
const lateSec=t=>{const d=dlSec(t);return d==null?0:Math.max(0,(t.doneT==null?S.simT:t.doneT)-d)};
const deptLabel=c=>{const l=loc(c);return l?`${l.name} (${l.floor})`:c};
const SYS='Hệ thống';
const mini=(l,v,sub)=>`<div class="mini"><span>${l}</span><b>${v}</b>${sub?`<span class="sb">${sub}</span>`:''}</div>`;

/* ---- Số liệu theo ngày: một cấu trúc cho cả hôm nay (thật) và các ngày trước (mẫu) ----
   {label,dow,sample,deliv,tasks,ai,sim,completion,avgMin,
    dl,late,                     đơn giao có hạn đã xong / trong đó trễ
    bat,fb,adj,adjB,             số lô, lô dùng thuật toán dự phòng, số lần chỉnh tay, số lô có chỉnh tay
    lateRows:[[khoa,nguyênNhân]], dept:{khoa:số đơn giao xong},
    incs:[{type,by,secs}], incOpen}                                                                        */
const DOW=['CN','T2','T3','T4','T5','T6','T7'];
function rnd(i,k){const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)}
const hashS=s=>[...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))%100003,7);
function pickW(ws,u){const t=ws.reduce((a,b)=>a+b,0);let x=u*t;for(let i=0;i<ws.length;i++){x-=ws[i];if(x<0)return i}return ws.length-1}
function split(total,ws){const t=ws.reduce((a,b)=>a+b,0)||1,raw=ws.map(w=>w/t*total),out=raw.map(Math.floor);let left=total-out.reduce((a,b)=>a+b,0);
  raw.map((v,i)=>[v-Math.floor(v),i]).sort((a,b)=>b[0]-a[0]).forEach(([,i])=>{if(left>0){out[i]++;left--}});return out}
const OP_SPEED={'Trần Thị Mai':.85,'Phạm Văn Khoa':1.25,'Đỗ Thị Lan':1};
const INC_SECS={DISCONNECTED:[60,240],LOW_BATTERY:[30,150],FAULT:[120,420],SCHEDULE_LATE:[20,90],AI_DOWN:[15,60]};
function histDay(i){
  const d=new Date(2026,9,12-i),dow=d.getDay(),label=String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');
  const FIX={1:[29,301,388],2:[47,488,702],3:[35,376,498],4:[41,430,571],5:[44,455,640],6:[38,412,566]};
  let deliv,ai,sim;if(FIX[i]){[deliv,ai,sim]=FIX[i]}else{const wk=dow===0||dow===6?.7:1;deliv=Math.round((30+16*rnd(i,1))*wk);sim=Math.round(deliv*(13+2.5*rnd(i,2)));ai=Math.round(sim*(.68+.1*rnd(i,3)))}
  // điều phối: số lô, lô dự phòng, chỉnh tay
  const bat=Math.max(3,Math.round(deliv/6.5)),fb=(rnd(i,21)>.8?1:0)+(rnd(i,22)>.96?1:0);let adj=0,adjB=0;
  for(let b=0;b<bat;b++){if(rnd(i,40+b)>.62){const c=1+(rnd(i,80+b)>.7?1:0);adj+=c;adjB++}}
  // giao trễ: đơn có hạn, đơn trễ, khoa và nguyên nhân
  const dl=Math.round(deliv*.45),late=Math.round(dl*(.04+.12*rnd(i,5)));
  const depts=S.locs.filter(l=>l.kind==='DEPT'),W=depts.map(l=>.5+rnd(i,hashS(l.code))+l.x/1000);
  const cnt=split(deliv,W),dept={};depts.forEach((l,k)=>{if(cnt[k])dept[l.code]=cnt[k]});
  const lateW=depts.map((l,k)=>Math.pow(W[k],2.2)),lc={},lateRows=[];
  for(let k=0;k<late;k++){let a=pickW(lateW,rnd(i,500+k));for(let t=0;t<depts.length&&(lc[depts[a].code]||0)>=(cnt[a]||0);t++)a=(a+1)%depts.length;
    lc[depts[a].code]=(lc[depts[a].code]||0)+1;lateRows.push([depts[a].code,LC_ORDER[pickW([.22,.18,.22,.38],rnd(i,700+k))]])}
  // sự cố: loại, ai xử lý, mất bao lâu
  const pool=i>=2?['Trần Thị Mai','Phạm Văn Khoa','Đỗ Thị Lan']:['Trần Thị Mai','Phạm Văn Khoa'],types=[];
  const nInc=Math.floor(rnd(i,6)*4);for(let k=0;k<nInc;k++)types.push(Object.keys(INC_SECS)[pickW([.36,.24,.24,.1,.06],rnd(i,300+k))]);
  if(fb&&!types.includes('AI_DOWN'))types.push('AI_DOWN');
  const incs=types.map((type,k)=>{const [a,b]=INC_SECS[type];
    if(type==='DISCONNECTED'&&rnd(i,900+k)<.4)return {type,by:SYS,secs:Math.round(4+rnd(i,950+k)*11)};
    const by=pool[Math.floor(rnd(i,1000+k)*pool.length)];return {type,by,secs:Math.round((a+(b-a)*rnd(i,1100+k))*(OP_SPEED[by]||1))}});
  return {label,dow:DOW[dow],sample:true,deliv,tasks:deliv+4+(rnd(i,7)>.7?1:0),ai,sim,completion:.94+.05*rnd(i,4),avgMin:9+4*rnd(i,8),
    dl,late,bat,fb,adj,adjB,lateRows,dept,incs,incOpen:0}}
function liveDay(){
  const T=todayStats(),b=S.batches,del=S.tasks.filter(t=>MTYPE[t.type]&&MTYPE[t.type].mode==='BATCH'&&t.status==='completed'),dept={};
  del.forEach(t=>dept[t.dest]=(dept[t.dest]||0)+1);
  const lateT=del.filter(isLate);
  return {label:'12/10',dow:'T2',sample:false,deliv:T.deliv,tasks:T.total,ai:b.reduce((a,x)=>a+x.aiDist,0),sim:b.reduce((a,x)=>a+x.simpleDist,0),
    completion:T.done+T.failed?T.done/(T.done+T.failed):null,avgMin:T.avg==null?null:T.avg/60,
    dl:T.dlN,late:T.lateN,bat:b.length,fb:b.filter(x=>x.source==='FALLBACK').length,adj:b.reduce((a,x)=>a+(x.adjust||0),0),adjB:b.filter(x=>x.adjust>0).length,
    lateRows:lateT.map(t=>[t.dest,lateCause(t)]),dept,
    incs:S.incidents.filter(i=>i.status!=='open'&&i.resolvedT!=null).map(i=>({type:i.type,by:i.by||SYS,secs:i.resolvedT-i.time})),incOpen:S.incidents.filter(i=>i.status==='open').length}}
function rangeDays(n){const out=[];for(let i=n-1;i>=1;i--)out.push(histDay(i));out.push(liveDay());return out}
// gộp nhiều ngày thành các con số của trang báo cáo
function incStats(list){const op=list.filter(x=>x.by!==SYS),byOp={},byType={};
  op.forEach(x=>{const o=byOp[x.by]=byOp[x.by]||{n:0,sum:0,max:0};o.n++;o.sum+=x.secs;o.max=Math.max(o.max,x.secs);const t=byType[x.type]=byType[x.type]||{n:0,sum:0};t.n++;t.sum+=x.secs});
  return {n:list.length,op:op.length,auto:list.length-op.length,avgOp:op.length?op.reduce((a,x)=>a+x.secs,0)/op.length:null,maxOp:op.length?Math.max(...op.map(x=>x.secs)):null,byOp,byType}}
function repAgg(days){
  const sum=f=>days.reduce((a,d)=>a+(f(d)||0),0),w=(k,wk)=>{const xs=days.filter(d=>d[k]!=null),ws=xs.reduce((a,d)=>a+d[wk],0);return ws?xs.reduce((a,d)=>a+d[k]*d[wk],0)/ws:null};
  const o={deliv:sum(d=>d.deliv),tasks:sum(d=>d.tasks),ai:sum(d=>d.ai),sim:sum(d=>d.sim),dl:sum(d=>d.dl),late:sum(d=>d.late),bat:sum(d=>d.bat),fb:sum(d=>d.fb),adj:sum(d=>d.adj),adjB:sum(d=>d.adjB),incOpen:sum(d=>d.incOpen)};
  o.completion=w('completion','tasks');o.avgMin=w('avgMin','deliv');o.ontime=o.dl?1-o.late/o.dl:null;o.save=o.sim?1-o.ai/o.sim:null;
  o.fbRate=o.bat?o.fb/o.bat:null;o.adjRate=o.bat?o.adjB/o.bat:null;
  o.cause={};LC_ORDER.forEach(k=>o.cause[k]=0);o.dept={};
  days.forEach(d=>{Object.entries(d.dept).forEach(([c,n])=>{(o.dept[c]=o.dept[c]||{n:0,late:0,cause:{}}).n+=n});
    d.lateRows.forEach(([c,k])=>{o.cause[k]++;const x=o.dept[c]=o.dept[c]||{n:0,late:0,cause:{}};x.late++;x.cause[k]=(x.cause[k]||0)+1})});
  o.inc=incStats(days.flatMap(d=>d.incs));o.incN=o.inc.n+o.incOpen;return o}

/* ================= BIỂU ĐỒ (SVG/HTML thuần: hover, bàn phím, bảng thay thế) ================= */
const tipJ=(h,rows,f)=>esc(JSON.stringify({h,r:rows,f}));
function niceScale(v,n=4){if(v<=0)return {max:n,step:1};const raw=v/n,p=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/p;const s=(f<=1?1:f<=2?2:f<=5?5:10)*p;return {max:Math.ceil(v/s-1e-9)*s,step:s}}
function barP(x,y,w,h,r,round){if(h<=0)return '';r=round?Math.min(r,w/2,h):0;
  return r?`M${x},${y+h}V${y+r}Q${x},${y} ${x+r},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+h}Z`:`M${x},${y}H${x+w}V${y+h}H${x}Z`}
function xLabels(o,m,slot,H){const n=o.cats.length,every=n>24?3:n>14?2:1;return o.cats.map((c,i)=>{if(i%every&&!c.now)return '';const cx=m.l+slot*i+slot/2;
  return `<text x="${cx}" y="${H-8}" text-anchor="middle" class="${c.now?'strong':''}" ${c.future?'opacity=".55"':''}>${esc(c.l)}</text>`+(c.now?`<line x1="${cx-9}" x2="${cx+9}" y1="${H-m.b+3}" y2="${H-m.b+3}" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>`:'')}).join('')}
function yGrid(sc,m,W,y,fmt){let s='';for(let i=0;i*sc.step<=sc.max+1e-9;i++){const t=i*sc.step,yy=y(t);s+=`<line class="${i===0?'ax':'gl'}" x1="${m.l}" x2="${W-m.r}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"/><text x="${m.l-7}" y="${(yy+3.5).toFixed(1)}" text-anchor="end">${fmt?fmt(t):fmtK(t)}</text>`}return s}
function colChart(o){ // o:{cats:[{l,full,v:[..],now,future,f}],series:[{name,color}],stacked,h,aria,max}
  const W=640,H=o.h||220,m={l:36,r:8,t:16,b:28},iw=W-m.l-m.r,ih=H-m.t-m.b,n=o.cats.length,k=o.series.length,gap=2;
  const tot=c=>c.v.reduce((a,b)=>a+b,0);const maxV=Math.max(1,o.max||0,...o.cats.map(c=>o.stacked?tot(c):Math.max(0,...c.v)));
  const sc=niceScale(maxV),y=v=>m.t+ih-(v/sc.max)*ih,slot=iw/n;
  const bw=o.stacked?Math.min(24,slot*.56):Math.min(16,(slot*.72-(k-1)*gap)/k);
  let s=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria||'Biểu đồ cột')}">`+yGrid(sc,m,W,y);
  let best=-1,bestV=0;o.cats.forEach((c,i)=>{const t=o.stacked?tot(c):Math.max(0,...c.v);if(t>bestV){bestV=t;best=i}});
  o.cats.forEach((c,i)=>{const cx=m.l+slot*i+slot/2,x0=m.l+slot*i;
    const rows=o.series.map((se,j)=>[se.name,c.v[j],se.color]).filter(r=>!o.stacked||r[1]>0);if(o.stacked&&rows.length>1)rows.push(['Tổng',tot(c),null]);
    const label=(c.full||c.l)+': '+(o.series.map((se,j)=>se.name+' '+c.v[j]).join(', '));
    let g=`<g class="slot" tabindex="0" aria-label="${esc(label)}" data-tip="${tipJ(c.full||c.l,c.future?[]:rows,c.future?'Chưa tới giờ':c.f)}"><rect class="band" x="${x0.toFixed(1)}" y="${m.t}" width="${slot.toFixed(1)}" height="${ih}" rx="6"/>`;
    if(!c.future){
      if(o.stacked){let acc=0,top=-1;c.v.forEach((v,j)=>{if(v>0)top=j});
        c.v.forEach((v,j)=>{if(v<=0)return;const yt=y(acc+v),yb=y(acc),h=yb-yt-(acc>0?gap:0);
          g+=`<path class="mk" d="${barP(cx-bw/2,yt,bw,h,4,j===top)}" fill="${o.series[j].color}"/>`;acc+=v})}
      else{const gw=k*bw+(k-1)*gap;c.v.forEach((v,j)=>{const h=(v/sc.max)*ih;g+=`<path class="mk" d="${barP(cx-gw/2+j*(bw+gap),y(v),bw,h,4,true)}" fill="${o.series[j].color}"/>`})}
      if(o.stacked&&i===best&&bestV>0)g+=`<text x="${cx}" y="${(y(bestV)-6).toFixed(1)}" text-anchor="middle" class="strong">${bestV}</text>`}
    s+=g+'</g>'});
  return s+xLabels(o,m,slot,H)+'</svg>'}
function lineChart(o){ // o:{cats:[{l,full}],series:[{name,color,vals,area}],ticks:[..],fmt,h,aria}
  const W=640,H=o.h||210,m={l:40,r:14,t:14,b:28},iw=W-m.l-m.r,ih=H-m.t-m.b,n=o.cats.length,slot=iw/n;
  const vals=o.series.flatMap(se=>se.vals.filter(v=>v!=null));
  let sc;if(o.ticks){sc={min:o.ticks[0],max:o.ticks[o.ticks.length-1],step:o.ticks[1]-o.ticks[0]}}else{const q=niceScale(Math.max(1,...vals));sc={min:0,max:q.max,step:q.step}}
  const y=v=>m.t+ih-((v-sc.min)/(sc.max-sc.min))*ih,x=i=>m.l+slot*i+slot/2,fmt=o.fmt||(v=>fnum(v));
  let s=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria||'Biểu đồ đường')}">`;
  for(let t=sc.min;t<=sc.max+1e-9;t+=sc.step){const yy=y(t);s+=`<line class="${t===sc.min?'ax':'gl'}" x1="${m.l}" x2="${W-m.r}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"/><text x="${m.l-7}" y="${(yy+3.5).toFixed(1)}" text-anchor="end">${o.yfmt?o.yfmt(t):fmtK(t)}</text>`}
  if(o.ref){const yy=y(o.ref.v).toFixed(1);s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${yy}" y2="${yy}" stroke="var(--muted)" stroke-width="1" opacity=".7"/><text x="${m.l+6}" y="${(+yy-5).toFixed(1)}" text-anchor="start">${esc(o.ref.label)}</text>`}
  o.series.forEach(se=>{const pts=se.vals.map((v,i)=>v==null?null:[x(i),y(v)]).filter(Boolean);if(!pts.length)return;
    if(se.area&&pts.length>1)s+=`<path d="M${pts[0][0].toFixed(1)},${y(sc.min).toFixed(1)}L${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join('L')}L${pts[pts.length-1][0].toFixed(1)},${y(sc.min).toFixed(1)}Z" fill="${se.color}" opacity=".10"/>`;
    s+=`<path d="M${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join('L')}" fill="none" stroke="${se.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const L=pts[pts.length-1];s+=`<circle cx="${L[0].toFixed(1)}" cy="${L[1].toFixed(1)}" r="4" fill="${se.color}" stroke="var(--surface)" stroke-width="2"/>`});
  o.cats.forEach((c,i)=>{const cx=x(i),rows=o.series.map((se,j)=>[se.name,se.vals[i]==null?'—':fmt(se.vals[i]),se.color]);
    let g=`<g class="slot" tabindex="0" aria-label="${esc((c.full||c.l)+': '+rows.map(r=>r[0]+' '+r[1]).join(', '))}" data-tip="${tipJ(c.full||c.l,rows,c.f)}"><rect class="band" x="${(m.l+slot*i).toFixed(1)}" y="${m.t}" width="${slot.toFixed(1)}" height="${ih}" rx="6"/>`;
    g+=`<line class="hov xh" x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${m.t}" y2="${m.t+ih}"/>`;
    o.series.forEach(se=>{if(se.vals[i]!=null)g+=`<circle class="hov" cx="${cx.toFixed(1)}" cy="${y(se.vals[i]).toFixed(1)}" r="4" fill="${se.color}" stroke="var(--surface)" stroke-width="2"/>`});
    s+=g+'</g>'});
  return s+xLabels(o,m,slot,H)+'</svg>'}
function spark(vals,color,w=84,h=22){const v=vals.filter(x=>x!=null);if(v.length<2)return '';const mn=Math.min(...v),mx=Math.max(...v),rg=(mx-mn)||1;
  const pts=vals.map((x,i)=>x==null?null:[2+i*(w-8)/(vals.length-1),h-3-((x-mn)/rg)*(h-8)]).filter(Boolean);const L=pts[pts.length-1];
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join('L')}" fill="none" stroke="var(--gray-mark)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${L[0].toFixed(1)}" cy="${L[1].toFixed(1)}" r="3.5" fill="${color||'var(--accent)'}" stroke="var(--surface)" stroke-width="2"/></svg>`}
function hBars(o){ // o:{rows:[{l,sub,act,id,segs:[{v,name,color,fmt}],val}],max,pct,marks:[{at,label}]}
  return `<div class="hb">${o.rows.map(r=>{const tot=r.segs.reduce((a,x)=>a+x.v,0),den=o.pct?(tot||1):(o.max||Math.max(1,tot));
    const rows=r.segs.filter(x=>x.v>0).map(x=>[x.name,x.fmt||fnum(x.v),x.color]);
    const segs=r.segs.filter(x=>x.v>0).map(x=>`<i class="hb-s" style="width:${(x.v/den*100).toFixed(2)}%;background:${x.color}" tabindex="0" aria-label="${esc(r.l+': '+x.name+' '+(x.fmt||fnum(x.v)))}" data-tip="${tipJ(r.l,rows,r.tf)}"></i>`).join('');
    const marks=(o.marks||[]).map(mk=>`<u style="left:${mk.at}%" title="${esc(mk.label||'')}"></u>`).join('');
    return `<div class="hb-r"><div class="hb-l">${r.act?`<a href="#" data-act="${r.act}" data-id="${esc(r.id)}"><b>${esc(r.l)}</b></a>`:`<b>${esc(r.l)}</b>`}${r.sub?`<small>${r.sub}</small>`:''}</div><div class="hb-t">${segs}${marks}</div><div class="hb-v">${r.val==null?'':r.val}</div></div>`}).join('')}</div>`}
const chLegend=(items)=>`<div class="lg">${items.map(x=>`<span><i class="${x.line?'ln':''}" style="background:${x.color}"></i>${esc(x.name)}${x.val!=null?` <b>${x.val}</b>`:''}</span>`).join('')}</div>`;
function chartCard(title,sub,chart,lg,foot){
  return `<section class="ch-card"><div class="ch-head"><div><h2>${title}</h2>${sub?`<p>${sub}</p>`:''}</div></div>${lg||''}<div class="ch-plot">${chart}</div>${foot?`<p class="ch-foot">${foot}</p>`:''}</section>`}
function tipShow(el,cx,cy){let d;try{d=JSON.parse(el.getAttribute('data-tip'))}catch(e){return}const t=document.getElementById('tip');if(!t)return;t.textContent='';
  const h=document.createElement('div');h.className='tip-h';h.textContent=d.h;t.appendChild(h);
  (d.r||[]).forEach(r=>{const row=document.createElement('div');row.className='tip-r';const k=document.createElement('i');k.style.background=r[2]||'transparent';const nm=document.createElement('span');nm.textContent=r[0];const v=document.createElement('b');v.textContent=r[1];row.append(k,nm,v);t.appendChild(row)});
  if(d.f){const f=document.createElement('div');f.className='tip-f';f.textContent=d.f;t.appendChild(f)}
  t.hidden=false;S.hold=true;S.holdT=Date.now();tipMove(cx,cy)}
function tipMove(cx,cy){const t=document.getElementById('tip');if(!t||t.hidden)return;S.holdT=Date.now();const w=t.offsetWidth,h=t.offsetHeight;let x=cx+14,y=cy+16;if(x+w>innerWidth-8)x=cx-w-14;if(y+h>innerHeight-8)y=cy-h-14;t.style.left=Math.max(8,x)+'px';t.style.top=Math.max(8,y)+'px'}
function tipHide(){const t=document.getElementById('tip');if(t)t.hidden=true;S.hold=false;tipEl=null}
function kpi(label,value,sub,o={}){return `<div class="kpi"><span>${label}</span><b${o.color?` style="color:${o.color}"`:''}>${value}</b>${sub?`<span class="sb">${sub}</span>`:''}${o.meter!=null?`<div class="mt"><i class="${o.mk||''}" style="width:${Math.max(0,Math.min(100,o.meter)).toFixed(1)}%"></i>${o.goal!=null?`<u style="left:${o.goal}%" title="Mục tiêu ${o.goal}%"></u>`:''}</div>`:''}</div>`}

/* ================= HÌNH HỌC & DI CHUYỂN ================= */
function placeHome(){const anc=r=>(r.state==='charging'&&r.station&&loc(r.station))?r.station:r.home;const groups={};
  S.robots.forEach(r=>{if(r.state==='idle'||r.state==='charging'||r.state==='maintenance'||r.state==='waiting'||r.state==='suspended')(groups[anc(r)]=groups[anc(r)]||[]).push(r)});
  Object.entries(groups).forEach(([a,g])=>{const h=loc(a);if(!h)return;g.forEach((r,i)=>{r.x=h.x+(i-(g.length-1)/2)*26;r.y=h.y})})}
function sameRoom(a,b){return Math.abs(a.x-b.x)<75 && ((a.y<CORR_Y-20&&b.y<CORR_Y-20)||(a.y>CORR_Y+20&&b.y>CORR_Y+20))}
function pathPts(a,b){if(sameRoom(a,b))return [{x:b.x,y:b.y}];const p=[];if(Math.abs(a.y-CORR_Y)>1)p.push({x:a.x,y:CORR_Y});p.push({x:b.x,y:CORR_Y});if(Math.abs(b.y-CORR_Y)>1)p.push({x:b.x,y:b.y});return p}
function pathLen(a,b){let L=0,c=a;pathPts(a,b).forEach(p=>{L+=Math.hypot(p.x-c.x,p.y-c.y);c=p});return L/10} // mét
function routeLen(pts){let L=0;for(let i=1;i<pts.length;i++)L+=pathLen(pts[i-1],pts[i]);return L}
function pickupOf(type,floor){const m=MTYPE[type];if(!m||!m.pickupKind)return null;const o=m.pickups&&m.pickups[floor],l=o&&loc(o);if(l&&l.floor===floor)return l;return S.locs.find(x=>x.floor===floor&&x.kind===m.pickupKind)||null}
const PK_LABEL={PHARMACY:'phòng thuốc',STORAGE:'kho vật tư',SPECIMEN:'phòng thu mẫu'};

/* ================= ĐIỂM ƯU TIÊN (BR-07) ================= */
function scoreParts(t){const lv=S.config.levels[t.priority];let dl=0;const d=toSec(t.deadline);if(d!==null){const left=(d-S.simT)/60;dl=left<=30?25:left<=60?15:left<=120?5:0}const w=Math.min(20,Math.floor((S.simT-t.createdT)/180));return {lv,dl,w,total:lv+dl+w+(t.requeued?15:0)}}
const score = t => scoreParts(t).total;

/* ================= ĐỒ THỊ BẢN ĐỒ (Dijkstra) =================
   Mỗi tầng là một đồ thị: điểm (vị trí, nút giao với hành lang) và đoạn nối. 10 px = 1 m.
   Đồ thị sinh từ danh sách vị trí Administrator đã nhập: thêm, sửa, xoá vị trí thì đồ thị tự cập nhật. */
let GC={};
function gReset(){GC={}}
function graphOf(floor){
  if(GC[floor])return GC[floor];
  const L=S.locs.filter(l=>l.floor===floor),n={},adj={},edges=[],chain=[];
  const addN=(id,x,y,real)=>{n[id]={id,x,y,real};adj[id]=[]};
  const link=(a,b)=>{const d=Math.hypot(n[a].x-n[b].x,n[a].y-n[b].y);adj[a].push([b,d]);adj[b].push([a,d]);edges.push([a,b])};
  L.forEach(l=>addN(l.code,l.x,l.y,true));
  const rooms=L.filter(l=>l.rw);
  L.forEach(l=>{
    if(Math.abs(l.y-CORR_Y)<=1){chain.push(l.code);return}
    if(l.rw){const j='J:'+l.code;addN(j,l.x,CORR_Y,false);link(l.code,j);chain.push(j);return}
    const host=rooms.filter(r=>Math.abs(r.x-l.x)<75&&((r.y<CORR_Y)===(l.y<CORR_Y))).sort((a,b)=>Math.abs(a.x-l.x)-Math.abs(b.x-l.x))[0];
    if(host){link(l.code,host.code);return}
    const j='J:'+l.code;addN(j,l.x,CORR_Y,false);link(l.code,j);chain.push(j)});
  chain.sort((a,b)=>n[a].x-n[b].x);for(let i=1;i<chain.length;i++)link(chain[i-1],chain[i]);
  return GC[floor]={n,adj,edges,sp:{}}}
function gSP(floor,a){
  const G=graphOf(floor);if(G.sp[a])return G.sp[a];
  const d={},p={},done={};Object.keys(G.n).forEach(k=>d[k]=Infinity);
  if(!(a in d))return G.sp[a]={d,p};d[a]=0;
  for(;;){let u=null,best=Infinity;for(const k in d){if(!done[k]&&d[k]<best){best=d[k];u=k}}
    if(u===null)break;done[u]=1;G.adj[u].forEach(([v,w])=>{if(d[u]+w<d[v]){d[v]=d[u]+w;p[v]=u}})}
  return G.sp[a]={d,p}}
function gd(floor,a,b){ // khoảng cách ngắn nhất giữa hai vị trí (mét)
  if(a===b)return 0;const s=gSP(floor,a).d[b];
  if(s!==undefined&&s!==Infinity)return s/10;
  const x=loc(a),y=loc(b);return x&&y?Math.hypot(x.x-y.x,x.y-y.y)/10:0}

/* ================= AI LẬP KẾ HOẠCH (NSF-02) =================
   Mục tiêu 2 tầng: (1) tổng phút trễ nhân trọng số ưu tiên nhỏ nhất; (2) nếu bằng nhau, Σ trọng số × thời điểm giao + β × quãng đường nhỏ nhất.
   - Thứ tự điểm giao trong một chuyến: vét cạn (tới 5 điểm) nên tối ưu tuyệt đối.
   - Chia đơn cho robot: chèn tham lam rồi tìm kiếm cục bộ (chuyển một đơn, đổi chỗ hai đơn).
   - Mỗi tầng tính riêng vì robot không đổi tầng (BR-12).
   - Điểm ưu tiên BR-07 chỉ dùng để sắp hàng đợi và cho thuật toán dự phòng. */
const spd=r=>RTYPE[r.type].speed||1, spdT=t=>RTYPE[t].speed||1;
const STOP=()=>S.config.stopProd, GRACE=60, NEXT_ROUND=600;
const wOf=p=>S.config.w[p]||1;
const dn=t=>{const d=dlSec(t);return d==null?1e9:d};
const pk=t=>{const p=pickupOf(t.type,t.floor);return p?p.code:null};
const tt=(type,fl,a,b)=>gd(fl,a,b)/spdT(type);
const isPend=t=>t.status==='pending'||t.status==='waiting_robot';
const slotsOf=r=>RTYPE[r.type].slots||0;
let AVC=null;
function remLen(r){let L=0,x=r.x,y=r.y;r.wp.forEach(p=>{L+=Math.hypot(p.x-x,p.y-y);x=p.x;y=p.y});return L/10}
function availAt(r){ // lúc nào robot nhận được chuyến mới (null = hiện không dùng được)
  if(!r.connected||r.suspended||['fault','maintenance','offline','waiting','suspended'].includes(r.state))return null;
  if(r.state==='idle')return r.battery>=S.config.lowBat?S.simT:null;
  const chg=Math.max(0,(90-r.battery)/0.05);
  if(r.state==='charging')return S.simT+chg;
  const tr=trip(r.tripId),s=spd(r);
  if(!tr||r.state==='returning')return S.simT+remLen(r)/s+(r.goCharge?chg:0);
  let t=S.simT,at=tr.stops[tr.idx].loc;
  if(r.state==='stopped')t+=r.stopLeft;else t+=remLen(r)/s+STOP();
  for(let i=tr.idx+1;i<tr.stops.length;i++){t+=tt(r.type,r.floor,at,tr.stops[i].loc)+STOP();at=tr.stops[i].loc}
  return t+tt(r.type,r.floor,at,r.home)}
const availC=r=>{if(!AVC)return availAt(r);return r.id in AVC?AVC[r.id]:(AVC[r.id]=availAt(r))};
function runTrip(r,ts,t0){ // ts theo thứ tự giao, cùng điểm lấy
  const type=r.type,fl=ts[0].floor,p=pk(ts[0]);let t=t0+tt(type,fl,r.home,p)+STOP(),d=gd(fl,r.home,p),prev=p;const done={};
  ts.forEach(x=>{if(x.dest!==prev){t+=tt(type,fl,prev,x.dest)+STOP();d+=gd(fl,prev,x.dest)}done[x.id]=t;prev=x.dest});
  return {done,dist:d+gd(fl,prev,r.home),back:t+tt(type,fl,prev,r.home)}}
function scoreOf(ts,done,dist){let late=0,sum=0;
  ts.forEach(x=>{const w=wOf(x.priority),d=dlSec(x);if(d!=null)late+=w*Math.max(0,done[x.id]-(d+GRACE))/60;sum+=w*(done[x.id]-S.simT)/60});
  return {late,sum:sum+S.config.beta*dist}}
const better=(a,b)=>a.late<b.late-1e-6||(Math.abs(a.late-b.late)<=1e-6&&a.sum<b.sum-1e-6);
function perms(a){if(a.length<=1)return [a];const out=[];a.forEach((x,i)=>perms([...a.slice(0,i),...a.slice(i+1)]).forEach(p=>out.push([x,...p])));return out}
function bestSeq(r,ts){let best=null;
  const cand=ts.length<=5?perms(ts):[[...ts].sort((a,b)=>dn(a)-dn(b)||wOf(b.priority)-wOf(a.priority))];
  cand.forEach(p=>{const run=runTrip(r,p,S.simT),sc=scoreOf(p,run.done,run.dist);if(!best||better(sc,best.sc))best={seq:p,run,sc}});return best}
function evaluate(assign,fixedSeq,floor){ // assign: {robotId:[nhiệm vụ]}; đơn không có trong assign = đang chờ
  const trips=[],pred={};let late=0,sum=0,dist=0,finish=S.simT;const avail={};
  S.robots.forEach(r=>{if(r.floor!==floor||(r.id in assign))return;const t=availC(r);if(t!==null)(avail[r.type]=avail[r.type]||[]).push({r,t})});
  Object.keys(assign).forEach(rid=>{const r=robot(rid),ts=assign[rid];
    if(!ts.length){(avail[r.type]=avail[r.type]||[]).push({r,t:S.simT+NEXT_ROUND});return} // robot rảnh mà không được giao: đơn chờ phải đợi lượt điều phối sau
    const b=fixedSeq?(()=>{const run=runTrip(r,ts,S.simT);return {seq:ts,run,sc:scoreOf(ts,run.done,run.dist)}})():bestSeq(r,ts);
    trips.push({robotId:rid,floor,type:ts[0].type,pickup:pk(ts[0]),taskIds:b.seq.map(x=>x.id),dist:b.run.dist,back:b.run.back});
    b.seq.forEach(x=>{pred[x.id]={done:b.run.done[x.id],robotId:rid}});
    late+=b.sc.late;sum+=b.sc.sum;dist+=b.run.dist;finish=Math.max(finish,b.run.back);(avail[r.type]=avail[r.type]||[]).push({r,t:b.run.back})});
  const asg=new Set(Object.values(assign).flat().map(x=>x.id));
  const waiting=S.tasks.filter(x=>isPend(x)&&x.floor===floor&&!asg.has(x.id)).sort((a,b)=>wOf(b.priority)-wOf(a.priority)||dn(a)-dn(b));
  waiting.forEach(x=>{const type=MTYPE[x.type].robot,p=pk(x),pool=(avail[type]||[]).sort((a,b)=>a.t-b.t);let done;
    if(!pool.length||!p)done=S.simT+7200;
    else{const slot=pool[0];done=slot.t+tt(type,floor,slot.r.home,p)+tt(type,floor,p,x.dest)+2*STOP();slot.t=done+tt(type,floor,x.dest,slot.r.home)}
    pred[x.id]={done,robotId:null,waitFor:p?type:'PICKUP'};
    const w=wOf(x.priority),d=dlSec(x);if(d!=null)late+=w*Math.max(0,done-(d+GRACE))/60;sum+=w*(done-S.simT)/60});
  return {trips,waiting:waiting.map(x=>x.id),pred,late,sum,dist,finish}}
const fits=(r,list,x)=>MTYPE[x.type].robot===r.type&&r.floor===x.floor&&list.length<slotsOf(r)&&!!pk(x)&&(!list.length||pk(list[0])===pk(x));
function optimize(pend,robots,floor){
  const assign=Object.fromEntries(robots.map(r=>[r.id,[]]));
  const clone=a=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,[...v]]));
  const ev=a=>evaluate(a,false,floor);
  const order=[...pend].sort((a,b)=>dn(a)-dn(b)||wOf(b.priority)-wOf(a.priority));
  order.forEach(x=>{let best={a:assign,e:ev(assign)};
    robots.forEach(r=>{if(!fits(r,assign[r.id],x))return;const a=clone(assign);a[r.id].push(x);const e=ev(a);if(better(e,best.e))best={a,e}});
    Object.assign(assign,best.a)});
  for(let pass=0;pass<30;pass++){let improved=false,cur=ev(assign);
    for(const x of pend){const from=Object.keys(assign).find(k=>assign[k].includes(x))||null;
      for(const r of [...robots,null]){const a=clone(assign);if(from)a[from]=a[from].filter(y=>y!==x);
        if(r){if(r.id===from||!fits(r,a[r.id],x))continue;a[r.id].push(x)}else if(!from)continue;
        const e=ev(a);if(better(e,cur)){Object.keys(assign).forEach(k=>assign[k]=a[k]);cur=e;improved=true;break}}}
    const ids=Object.keys(assign);
    for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(const x of assign[ids[i]])for(const y of assign[ids[j]]){
      const a=clone(assign);a[ids[i]]=a[ids[i]].filter(z=>z!==x);a[ids[j]]=a[ids[j]].filter(z=>z!==y);
      if(!fits(robot(ids[i]),a[ids[i]],y)||!fits(robot(ids[j]),a[ids[j]],x))continue;a[ids[i]].push(y);a[ids[j]].push(x);
      const e=ev(a);if(better(e,cur)){Object.keys(assign).forEach(k=>assign[k]=a[k]);cur=e;improved=true}}
    if(!improved)break}
  return assign}
function baselineAssign(pend,robots){ // cách xếp đơn giản để so sánh: theo thứ tự nhập, lấp robot lần lượt
  const assign=Object.fromEntries(robots.map(r=>[r.id,[]]));
  [...pend].sort((a,b)=>a.id.localeCompare(b.id)).forEach(x=>{const r=robots.find(r=>fits(r,assign[r.id],x));if(r)assign[r.id].push(x)});return assign}
function fallbackAssign(pend,robots,floor){ // thuật toán dự phòng (BR-15): mỗi chuyến chở 1 đơn; lấy đơn theo điểm ưu tiên từ cao xuống, giao cho robot rảnh đúng loại gần điểm lấy nhất
  const asg=Object.fromEntries(robots.map(r=>[r.id,[]])),used=new Set();
  [...pend].filter(t=>pk(t)).sort((a,b)=>score(b)-score(a)).forEach(t=>{const p=pk(t);
    const r=robots.filter(x=>!used.has(x.id)&&MTYPE[t.type].robot===x.type).sort((a,b)=>gd(floor,a.home,p)-gd(floor,b.home,p))[0];
    if(r){asg[r.id]=[t];used.add(r.id)}});
  return asg}
function reasonFor(x,p){ // vì sao đơn này trễ
  const pr=p.pred[x.id],d=dlSec(x);if(d==null||!pr||pr.done<d+GRACE)return null;
  const late=Math.ceil((pr.done-d)/60);
  if(!pr.robotId){
    if(pr.waitFor==='PICKUP')return {late,why:`Tầng ${x.floor} chưa có điểm lấy hàng cho loại nhiệm vụ này (BR-04)`};
    if(!S.robots.some(r=>r.type===pr.waitFor&&r.floor===x.floor))return {late,why:`Tầng ${x.floor} chưa có ${RTYPE[pr.waitFor].name.toLowerCase()}`};
    return {late,why:`Không còn ${RTYPE[pr.waitFor].name.toLowerCase()} rảnh trên tầng ${x.floor}. Sớm nhất giao lúc ${hhmm(pr.done)}`}}
  const r=robot(pr.robotId),pp=pk(x),solo=S.simT+tt(r.type,x.floor,r.home,pp)+tt(r.type,x.floor,pp,x.dest)+2*STOP();
  if(solo>=d+GRACE)return {late,why:`Hạn quá sát: đi riêng một chuyến cũng chỉ tới lúc ${hhmm(solo)}`};
  return {late,why:'Đi chung chuyến để giữ đúng hạn cho đơn gấp hơn'}}
function compose(plan,assign,fixed){ // tính lại mọi con số của kế hoạch từ phép gán {robotId:[nhiệm vụ]}
  const own=!AVC;if(own){gReset();AVC={}}
  try{
    plan.trips=[];plan.waiting=[];plan.pred={};plan.late=0;plan.sum=0;plan.dist=0;plan.finish=S.simT;
    [...new Set(S.tasks.filter(isPend).map(t=>t.floor))].filter(f=>!myFloor()||f===myFloor()).forEach(f=>{const a={};
      Object.keys(assign).forEach(id=>{const r=robot(id);if(r&&r.floor===f)a[id]=assign[id]});
      const e=evaluate(a,fixed,f);plan.trips.push(...e.trips);plan.waiting.push(...e.waiting);Object.assign(plan.pred,e.pred);
      plan.late+=e.late;plan.sum+=e.sum;plan.dist+=e.dist;plan.finish=Math.max(plan.finish,e.finish)});
    plan.reasons={};S.tasks.filter(isPend).forEach(x=>{const r=reasonFor(x,plan);if(r)plan.reasons[x.id]=r});
    plan.ai={dist:plan.dist,trips:plan.trips.length,time:plan.finish-S.simT};
  }finally{if(own)AVC=null}}
function buildPlan(mode,why){ // mode: 'AI' | 'FALLBACK'
  gReset();AVC={};
  const plan={floor:myFloor(),source:mode,why:why||'',created:S.simT,adjust:0,robotsAtPlan:[],base:{late:0,dist:0,pred:{}}};
  try{
    const pend=S.tasks.filter(isPend),asg={};
    [...new Set(pend.map(t=>t.floor))].filter(f=>!myFloor()||f===myFloor()).forEach(f=>{
      const fp=pend.filter(t=>t.floor===f),robots=S.robots.filter(r=>r.floor===f&&r.connected&&r.state==='idle'&&!r.suspended&&r.battery>=S.config.lowBat);
      plan.robotsAtPlan.push(...robots.map(r=>r.id));
      Object.assign(asg,mode==='FALLBACK'?fallbackAssign(fp,robots,f):optimize(fp,robots,f));
      const b=evaluate(baselineAssign(fp,robots),true,f);plan.base.late+=b.late;plan.base.dist+=b.dist;Object.assign(plan.base.pred,b.pred)});
    compose(plan,asg,mode==='FALLBACK');
  }finally{AVC=null}
  plan.simple={dist:plan.base.dist};return plan}
function draftPlan(why){S.plan=buildPlan(S.aiDown?'FALLBACK':'AI',why);if(S.aiDown)aiDownIncident();return S.plan}
function currentAssign(){const a=Object.fromEntries(S.plan.robotsAtPlan.map(id=>[id,[]]));S.plan.trips.forEach(t=>{a[t.robotId]=t.taskIds.map(task)});return a}
function replanManual(a){compose(S.plan,a,false);S.plan.adjust++}
function moveTask(id,to){const a=currentAssign(),x=task(id);Object.keys(a).forEach(k=>{a[k]=a[k].filter(y=>y!==x)});
  if(to){const r=robot(to);if(!r||!(to in a))return {error:`${to} không có trong kế hoạch này`};
    if(!fits(r,a[to],x))return {error:a[to].length>=slotsOf(r)?`${to} đã đầy ${slotsOf(r)} ngăn (BR-11)`:`${to} đang chở hàng từ điểm lấy khác (BR-10) hoặc sai loại robot (BR-13)`};
    a[to].push(x)}
  replanManual(a);log('Chỉnh kế hoạch',`chuyển ${id} → ${to||'chờ'}`);return {ok:true}}
function setPriority(id,p){const t=task(id);t.priority=p;replanManual(currentAssign());log('Chỉnh kế hoạch',`đổi ưu tiên ${id} → ${PRI[p]}`)}

/* ================= SỰ KIỆN VẬN HÀNH, MQTT, KỊCH BẢN ================= */
function emit(kind,text,extra){
  const e={t:S.simT,kind,text,...(extra||{})};S.events.push(e);if(S.events.length>300)S.events.shift();
  if(S.role==='op'){if(kind==='file')toast(esc(text),'file','sc10');else if(kind==='draft')toast(esc(text),'draft','sc11');else if(kind==='crit')toast(esc(text),'crit')}
  if((kind==='draft'||kind==='file')&&(S.route==='sc11'||S.route==='sc10')&&typeof renderPage==='function'&&!MODAL&&!busyEl())renderPage();
  return e}
function mqtt(topic,dir,payload){S.mqtt.push({t:S.simT,topic,dir,payload});if(S.mqtt.length>400)S.mqtt.shift()}
const STEPS=[
  ['file','Nhận file từ bệnh viện','Mở “Tạo nhiệm vụ”, tab Import file Excel, bấm “Mở” ở file bệnh viện gửi (nằm ngoài hệ thống).','sc10'],
  ['import','Kiểm tra và tạo nhiệm vụ','Xem dòng nào bị loại và vì sao, mỗi dòng được tách thành mấy nhiệm vụ theo sức chứa ngăn, rồi bấm “Tạo nhiệm vụ”.','sc10'],
  ['plan','Điều phối: lập kế hoạch','Ở màn Điều phối bấm “Lập kế hoạch”. Xem đơn nào sẽ trễ và vì sao, so AI với cách xếp theo thứ tự nhập.','sc11'],
  ['release','Phát lệnh','Bấm “Phát lệnh”: mọi chuyến được gửi cùng lúc, mỗi robot một lệnh MQTT.','sc11'],
  ['deliver','Robot đi giao','Theo dõi robot trên bản đồ. Tới khoa, cảm biến ngăn tự xác nhận khi hàng được lấy ra; hết giờ còn hàng thì giao không thành công.','sc13'],
  ['draft','Robot rảnh, kế hoạch tự soạn','Khi robot về trạm mà còn đơn chờ, hệ thống tự soạn kế hoạch và báo. Operator chỉ cần bấm Phát lệnh.','sc11']];
function guideInner(){const cur=STEPS.findIndex(s=>!S.guide[s[0]]);
  return STEPS.map((s,i)=>`<span class="st ${S.guide[s[0]]?'done':i===cur?'cur':''}" data-act="nav" data-r="${s[3]}">${S.guide[s[0]]?'✓':i+1}. ${s[1]}</span>`).join('')+
   `<div class="hint">${cur<0?'<b>Đã đi hết kịch bản.</b> Tải lại trang để chạy lại từ đầu.':`<b>Bước tiếp theo:</b> ${STEPS[cur][2]}`}</div>`}
function renderGuide(){const g=document.getElementById('guide');if(g)g.innerHTML=guideInner()}
function gdone(k){if(!S.guide[k]){S.guide[k]=true;renderGuide()}}
function autoDraft(r){if(offFloor(r))return; // robot vừa rảnh mà còn đơn chờ: hệ thống tự soạn kế hoạch, Operator chỉ cần bấm Phát lệnh (mục 8)
  const pend=S.tasks.filter(x=>isPend(x)&&x.floor===r.floor&&MTYPE[x.type].robot===r.type);if(!pend.length)return;
  if(S.plan&&S.plan.adjust){emit('draft',`${r.id} vừa rảnh nhưng kế hoạch đang có chỉnh tay. Bấm “Lập lại kế hoạch” nếu muốn đưa ${r.id} vào.`);return}
  const quiet=S.lastDraftT!=null&&S.simT-S.lastDraftT<45;S.lastDraftT=S.simT;
  const plan=draftPlan(`Tự soạn vì ${r.id} vừa rảnh`);if(!plan.trips.length)return;
  if(!quiet)emit('draft',`Có kế hoạch mới cho ${S.tasks.filter(isPend).length} nhiệm vụ đang chờ vì ${r.id} vừa rảnh. Mở “Kế hoạch điều phối” để phát lệnh.`);
  log('Tự soạn kế hoạch',`${r.id} vừa rảnh · ${plan.trips.length} chuyến`,'Hệ thống')}
function tickOps(){
  S.files.forEach(f=>{if(!f.arrived&&S.simT>=f.at){f.arrived=true;emit('file',`Bệnh viện gửi file mới: ${f.name} (${f.from}, ${f.rows.length} dòng)`,{fileId:f.id})}});
  S.tasks.forEach(x=>{if(!x.overdue&&x.deadline&&x.status!=='completed'&&x.status!=='failed'&&MTYPE[x.type]&&MTYPE[x.type].mode==='BATCH'&&isLate(x)){x.overdue=true;
    emit('crit',`QUÁ HẠN: ${x.id} tới ${locName(x.dest)} (hạn ${x.deadline}) chưa giao. Operator gọi báo khoa.`)}})}
function dueChip(done,dl){if(dl==null)return '<span class="muted">không có hạn</span>';
  return done>=dl+GRACE?`<span class="chip crit plain">trễ ${Math.ceil((done-dl)/60)}'</span>`:`<span class="chip ok plain">kịp, dư ${Math.max(0,Math.floor((dl-done)/60))}'</span>`}
/* ================= THỰC THI ================= */
function stopPoint(l){return {x:l.x,y:l.y}}
function startLeg(r){const tr=trip(r.tripId);const st=tr.stops[tr.idx];r.wp=pathPts(r,stopPoint(loc(st.loc)));r.state='moving'}
function release(){
  const p=S.plan;if(!p||!p.trips.length)return false;
  // mục 7: kiểm tra lại robot ngay lúc phát lệnh; nếu có robot đã đổi trạng thái thì lập lại kế hoạch
  const stale=[...new Set(p.trips.filter(t=>{const r=robot(t.robotId);return !r||!r.connected||r.suspended||r.state!=='idle'||r.battery<S.config.lowBat}).map(t=>t.robotId))];
  if(stale.length){draftPlan('Lập lại vì robot thay đổi');log('Lập lại kế hoạch',`${stale.join(', ')} không còn sẵn sàng khi phát lệnh`,'Hệ thống');
    toast(`${stale.join(', ')} không còn sẵn sàng. Hệ thống đã lập lại kế hoạch, Operator xem lại trước khi phát lệnh.`,'crit');return false}
  const auto=!!p.why&&p.why.startsWith('Tự');
  const bid='L-'+String(seqBatch++).padStart(3,'0');
  p.trips.forEach(pt=>{const r=robot(pt.robotId);const id=nextTrip();
    const stops=mkStops(pt.pickup,pt.taskIds);
    S.trips.push({id,robotId:r.id,kind:'DELIVERY',stops,idx:0,status:'active',batchId:bid,start:S.simT});
    pt.taskIds.forEach((tid,k)=>{const t=task(tid);t.slot=k+1;t.status='assigned';t.robotId=r.id;t.tripId=id;t.relT=S.simT;t.batchId=bid;t.eta=p.pred[tid].done});
    mqtt(`rmms/v1/${r.id}/order`,'→ robot',{orderId:id,robotId:r.id,issuedAt:hhmm(S.simT),stops:stops.map((s,i)=>({seq:i+1,nodeId:s.loc,action:s.kind==='pickup'?'PICKUP':'DROP',taskIds:s.taskIds})),compartments:pt.taskIds.map((tid,k)=>({slot:k+1,taskId:tid,item:task(tid).item||null,qty:task(tid).qty||null,expectedKg:tKg(task(tid))})),returnTo:r.home});
    r.goCharge=false;r.chgWait=false;r.tripId=id;startLeg(r);
    emit('ok',`${r.id} nhận chuyến ${id}: lấy hàng ở ${locName(pt.pickup)}, ${pt.taskIds.length} ngăn, giao ${stops.length-1} khoa`)});
  p.waiting.forEach(tid=>{const t=task(tid);t.status='waiting_robot';t.waitedRobot=true});
  const tasksN=p.trips.reduce((a,t)=>a+t.taskIds.length,0);
  S.batches.push({id:bid,time:S.simT,by:S.user.name,tasks:tasksN,trips:p.trips.length,source:p.source,adjust:p.adjust,aiDist:Math.round(p.dist),simpleDist:Math.round(p.base.dist),result:'Đang chạy',tripIds:S.trips.slice(-p.trips.length).map(t=>t.id)});
  log('Phát lệnh',`${bid} · ${p.trips.length} chuyến · ${tasksN} nhiệm vụ${p.source==='FALLBACK'?' · thuật toán dự phòng':''}`);
  emit('info',`Operator phát lệnh ${bid}: ${p.trips.length} chuyến chạy cùng lúc`);
  if(p.waiting.length)emit('warn',`${p.waiting.length} nhiệm vụ còn chờ robot rảnh`);
  S.plan=null;toast(`Đã phát lệnh ${bid}: ${p.trips.length} chuyến`);
  if(S.freezeAuto){S.freezeAuto=false;S.freeze=false}
  const first=!S.guide.release;gdone('release');if(auto&&!first)gdone('draft');
  return true}
// điểm dừng của chuyến: lấy hàng một lần, các ngăn cùng giao một khoa thì gộp vào một điểm dừng
function mkStops(pickup,ids){const st=[{loc:pickup,kind:'pickup',taskIds:[...ids],done:false}];
  ids.forEach(id=>{const t=task(id),last=st[st.length-1];if(last.kind==='drop'&&last.loc===t.dest)last.taskIds.push(id);else st.push({loc:t.dest,kind:'drop',taskIds:[id],done:false})});return st}
function simTake(t){ // giả lập lúc khoa lấy hàng ra khỏi ngăn: 15 đến 70 giây sau khi robot tới; cứ 7 đơn có 1 đơn khoa không lấy (để thấy timeout)
  const n=parseInt(String(t.id).replace(/\D/g,''),10)||0;if(S.simMiss&&n%7===0)return null;return S.simT+15+(n*37)%55}
const slotTxt=a=>a.cells.map(c=>'ngăn '+(c.slot||'?')).join(', ');
function arrive(r){
  const tr=trip(r.tripId);
  if(!tr){ // về tới trạm
    r.speedNow=0;
    if(r.goCharge&&!r.suspended){
      const st=stationFor(r);
      if(st){r.state='charging';r.station=st.code;r.chgWait=false;r.target=null;r.stat.charges++;placeHome();
        emit('info',`${r.id} cắm sạc tại ${st.name} (${chargingAt(st.code).length}/${stPorts(st)} cổng)`);
        mqtt(`rmms/v1/${r.id}/state`,'← robot',{robotId:r.id,status:'CHARGING',isConnected:true,stationId:st.code,battery:Math.round(r.battery)});return}
      r.state='idle';r.chgWait=true;r.target=null;placeHome();
      emit('warn',`${r.id} chờ cổng sạc: mọi trạm sạc cùng tầng đang đầy`);return}
    if(r.suspended)r.goCharge=false;
    r.state=settle(r,'idle');r.target=null;placeHome();
    if(r.state==='idle'){emit('info',`${r.id} đã về trạm, sẵn sàng`);mqtt(`rmms/v1/${r.id}/state`,'← robot',{robotId:r.id,status:'AVAILABLE',isConnected:true,nodeId:r.home,battery:Math.round(r.battery)});autoDraft(r)}
    return}
  const st=tr.stops[tr.idx];
  r.state='stopped';r.speedNow=0;r.stopLeft=S.config.stopProd;r.await=null;
  if(st.kind==='pickup'&&r.shortNext){r.shortNext=false;r.short={ids:[st.taskIds[st.taskIds.length-1]]}}
  if(st.kind==='drop'){const ts=st.taskIds.map(task).filter(t=>t&&t.status!=='completed'&&t.status!=='failed'&&!t.misTaken);
    if(ts.length){const to=Math.max(...ts.map(t=>(MTYPE[t.type]&&MTYPE[t.type].confirmTimeout)||180));
      ts.forEach(t=>{t.arrivedT=S.simT;t.awaitConfirm=true;t.status='in_progress'});
      r.stopLeft=to;r.await={t0:S.simT,timeout:to,dept:st.loc,cells:ts.map(t=>({taskId:t.id,slot:t.slot||0,kg0:tKg(t),kg:tKg(t),at:simTake(t),btn:simBtn(t),done:false,t:null}))};
      mqtt(`rmms/v1/${r.id}/state`,'← robot',{robotId:r.id,event:'ARRIVED',orderId:tr.id,seq:tr.idx+1,nodeId:st.loc,openCompartments:r.await.cells.map(c=>({slot:c.slot,taskId:c.taskId})),waitSec:to});
      emit('info',`${r.id} tới ${locName(st.loc)}, mở ${slotTxt(r.await)}, chờ khoa lấy hàng (tối đa ${mmss(to)})`)}}
  else if(st.kind==='return')emit('info',`${r.id} về tới ${locName(st.loc)}, dỡ ${st.taskIds.length} ngăn hàng giao không thành công`);
}
// cảm biến ngăn báo ngăn trống (khoa đã lấy hết hàng): đơn trong ngăn đó hoàn thành
function cellTaken(r,c){const a=r.await,tr=trip(r.tripId),t=task(c.taskId);c.done=true;c.t=S.simT;c.kg=0;
  mqtt(`rmms/v1/${r.id}/state`,'← robot',{robotId:r.id,event:'COMPARTMENT_EMPTY',orderId:tr?tr.id:null,slot:c.slot,taskId:c.taskId,empty:true});
  if(!t)return;t.status='completed';t.awaitConfirm=false;t.doneT=t.arrivedT!=null?t.arrivedT:S.simT;t.confirm={mode:'sensor',t:S.simT,wait:S.simT-a.t0,timeout:a.timeout,kg:c.kg0};
  const d=dlSec(t),late=d!=null&&t.doneT>=d+GRACE;
  emit(late?'crit':'ok',`${r.id} đã giao ${locName(t.dest)} (${t.id}): cảm biến ngăn ${c.slot} báo ngăn trống`+(d==null?'':late?`, TRỄ ${Math.ceil((t.doneT-d)/60)} phút`:', đúng hạn'));
  log('Cảm biến xác nhận giao hàng',`${t.id} · ${locName(t.dest)} · ngăn ${c.slot} · ${r.id}`,SYS);gdone('deliver')}
// đóng điểm giao: mọi ngăn đã trống, hoặc hết thời gian chờ (ngăn còn hàng = giao không thành công, robot mang hàng về)
function closeStop(r){ // A1: đóng điểm giao; ngăn còn hàng = DELIVERY_FAILED (người nhận vắng), robot giao nốt rồi mang hàng về
  const a=r.await,tr=trip(r.tripId);if(!a||!tr)return false;r.await=null;
  const left=a.cells.filter(c=>!c.done),dn=locName(a.dept),pk=tr.stops.find(s=>s.kind==='pickup'),wait=S.simT-a.t0;
  left.forEach(c=>{const t=task(c.taskId);if(!t)return;t.status='failed';t.awaitConfirm=false;t.deliveryFail=true;t.onboard=true;t.doneT=S.simT;t.failCount=(t.failCount||0)+1;
    t.failReason=`Người nhận vắng: chờ ${mmss(wait)} mà cảm biến ngăn ${c.slot} vẫn báo còn hàng`;
    (t.fails=t.fails||[]).push({t:S.simT,reason:'Người nhận vắng',robot:r.id,relT:t.relT,arrT:t.arrivedT});
    t.confirm={mode:'timeout',t:S.simT,wait,timeout:a.timeout,kg:c.kg};
    log('Giao không thành công',`${t.id} · ${dn} · ngăn ${c.slot} còn hàng · người nhận vắng`,SYS);
    if(t.failCount>=2)emit('warn',`${t.id} đã giao không thành công ${t.failCount} lần, hệ thống không tự giao lại (đề xuất A1). Operator gọi khoa trước khi quyết định.`)});
  if(left.length)emit('crit',`${dn}: ${left.map(c=>c.taskId).join(', ')} giao không thành công (người nhận vắng). ${r.id} khoá ${left.map(c=>'ngăn '+c.slot).join(', ')}, giao nốt các điểm còn lại rồi mang hàng về ${pk?locName(pk.loc):'điểm lấy'} (A1).`);
  mqtt(`rmms/v1/${r.id}/command`,'→ robot',{command:'CLOSE_AND_CONTINUE',orderId:tr.id,seq:tr.idx+1,reason:left.length?'NO_RECIPIENT':'ALL_TAKEN',lockedSlots:left.map(c=>c.slot)});
  stopDone(r);return true}
function stopDone(r){
  const tr=trip(r.tripId);const st=tr.stops[tr.idx];st.done=true;st.doneT=S.simT;
  mqtt(`rmms/v1/${r.id}/state`,'← robot',{robotId:r.id,event:'STOP_COMPLETED',orderId:tr.id,seq:tr.idx+1,nodeId:st.loc,battery:Math.round(r.battery)});
  if(st.kind==='pickup'){st.taskIds.forEach(tid=>{const t=task(tid);if(t&&t.status==='assigned')t.status='in_progress'});
    if(tr.kind==='DELIVERY'||tr.kind==='REASSIGN')emit('info',`${r.id} đã lấy hàng ở ${locName(st.loc)}: ${st.taskIds.length} ngăn, ${fkg(st.taskIds.reduce((a,id)=>a+tKg(task(id)),0))}`)}
  else if(st.kind==='drop')st.taskIds.forEach(tid=>{const t=task(tid);if(t&&t.status!=='completed'&&t.status!=='failed'&&!t.misTaken){t.status='completed';t.doneT=S.simT;t.awaitConfirm=false}});
  else if(st.kind==='return'){st.taskIds.forEach(tid=>{const t=task(tid);if(t){t.onboard=false;t.returnedT=S.simT;const f=(t.fails||[]).slice(-1)[0];if(f)f.retT=S.simT}});
    emit('warn',`${r.id} đã trả ${st.taskIds.length} ngăn về ${locName(st.loc)} (${st.taskIds.join(', ')}). Operator chọn giao lại hoặc huỷ ở Hàng chờ (A1).`);log('Trả hàng về điểm lấy',`${st.taskIds.join(', ')} · ${locName(st.loc)} · ${r.id}`,SYS)}
  tr.idx++;
  if(tr.idx>=tr.stops.length&&!tr.stops.some(s=>s.kind==='return')){ // còn ngăn giao không thành công: thêm điểm trả hàng về điểm lấy
    const pk=tr.stops.find(s=>s.kind==='pickup'),back=pk?pk.taskIds.filter(id=>{const t=task(id);return t&&t.onboard}):[];
    if(back.length){tr.stops.push({loc:pk.loc,kind:'return',taskIds:back,done:false});emit('info',`${r.id} mang ${back.length} ngăn chưa giao được về ${locName(pk.loc)}`);
      mqtt(`rmms/v1/${r.id}/order`,'→ robot',{orderId:tr.id,addStop:{seq:tr.stops.length,nodeId:pk.loc,action:'RETURN',taskIds:back}})}}
  if(tr.idx<tr.stops.length){startLeg(r);return}
  tr.status='done';tr.end=S.simT;if(tr.taskId){const t=task(tr.taskId);if(t){t.status='completed';t.doneT=S.simT}}
  log('Hoàn thành chuyến',`${tr.id} · ${r.id}`,'Hệ thống');
  if(tr.kind==='DELIVERY'||tr.kind==='REASSIGN')emit('info',`${r.id} xong chuyến ${tr.id}, quay về trạm`);
  const b=S.batches.find(b=>b.id===tr.batchId);if(b&&b.tripIds&&b.tripIds.every(id=>trip(id).status!=='active')){const ts=S.tasks.filter(t=>t.batchId===b.id),nf=ts.filter(t=>t.status==='failed').length;b.result=`${ts.filter(t=>t.status==='completed').length}/${ts.length} hoàn thành`+(nf?` · ${nf} không thành công`:'')}
  r.tripId=null;sendHome(r);
}
function sendHome(r){ // về trạm; robot đang cần sạc thì tới trạm còn cổng trống (trạm nhà trước, rồi trạm gần nhất cùng tầng)
  const st=r.goCharge&&!r.suspended?stationFor(r):null,tgt=st||loc(r.home);
  r.target=tgt?tgt.code:null;r.wp=pathPts(r,tgt);r.state='returning';if(!r.wp.length)arrive(r)}
function settle(r,def){return r.suspended&&!r.tripId?'suspended':def}
function schedRobot(s){const rt=MTYPE[s.type].robot;const L=S.robots.filter(x=>x.floor===s.floor&&x.type===rt&&!x.suspended);return L.find(x=>x.connected&&x.state==='idle'&&x.battery>=S.config.lowBat)||L[0]||null}
function accState(r,dt){const st=r.stat,s=r.connected?r.state:'offline';
  if(s==='moving'||s==='returning')st.tMove+=dt;else if(s==='stopped')st.tStop+=dt;else if(s==='idle'||s==='waiting')st.tIdle+=dt;else if(s==='charging')st.tCharge+=dt;else if(s==='fault'||s==='offline')st.tFault+=dt;else if(s==='maintenance')st.tMaint+=dt;else if(s==='suspended')st.tSusp+=dt}
function tick(dt){
  if(S.freeze)return;
  S.simT+=dt;
  S.robots.forEach(r=>{
    accState(r,dt);
    if(!r.connected){return}
    r.lastSeen=S.simT;
    if(r.selfFix){selfTick(r,dt);return}
    if(r.state==='moving'||r.state==='returning'){
      const sp=spd(r);let step=sp*10*dt,moved=0;r.speedNow=sp;const b0=r.battery;r.battery=Math.max(0,r.battery-0.012*dt);r.stat.batUsed+=b0-r.battery;
      while(step>0&&r.wp.length){const p=r.wp[0];const d=Math.hypot(p.x-r.x,p.y-r.y);if(d<=step){r.x=p.x;r.y=p.y;step-=d;moved+=d;r.wp.shift()}else{r.x+=(p.x-r.x)/d*step;r.y+=(p.y-r.y)/d*step;moved+=step;step=0}}
      r.stat.dist+=moved/10;
      if(S.simT-(r.lastPub||0)>=15){r.lastPub=S.simT;mqtt(`rmms/v1/${r.id}/state`,'← robot',{robotId:r.id,status:DBRS(r),isConnected:r.connected,x:+(r.x/10).toFixed(1),y:+(r.y/10).toFixed(1),battery:Math.round(r.battery)})}
      if(!r.wp.length)arrive(r);
    }else if(r.state==='stopped'){
      if(r.await){const a=r.await;
        a.cells.forEach(c=>{if(!c.done&&c.at!=null&&S.simT>=c.at)cellTaken(r,c)});
        if(a.cells.every(c=>c.done)){const al=a.alertId&&S.incidents.find(x=>x.id===a.alertId);if(al&&al.status==='open')closeInc(al,'Khoa đã lấy hàng, cảm biến báo ngăn trống',true);
          const last=Math.max(...a.cells.map(c=>c.t||0)),pressed=a.cells.every(c=>c.btn); // A2: có người bấm nút thì đi ngay, quên bấm thì tự đi sau DEPART_X giây
          if(pressed||S.simT-last>=DEPART_X){if(!pressed)emit('info',`${r.id} tại ${locName(a.dept)}: ngăn đã trống nhưng không ai bấm nút, robot tự đi sau ${DEPART_X} giây (A2)`);closeStop(r)}return}
        r.stopLeft-=dt;
        if(r.stopLeft<=0){const al=a.alertId&&S.incidents.find(x=>x.id===a.alertId);
          if(!al){const left=a.cells.filter(c=>!c.done);const i=raiseAlert(r,'NOT_RECEIVED',{remaining:left.map(c=>c.taskId),cargo:'onboard',stopLoc:a.dept,prop:'GO_ON',why:`${locName(a.dept)} chưa lấy hàng sau ${mmss(S.simT-a.t0)}, cảm biến ${left.map(c=>'ngăn '+c.slot).join(', ')} vẫn còn hàng`});a.alertId=i.id;r.stopLeft=A1_GRACE}
          else{if(al.status==='open')closeInc(al,`Operator không phản hồi trong ${A1_GRACE/60} phút, robot tự đi tiếp`,true);closeStop(r)}}}
      else{r.stopLeft-=dt;if(r.stopLeft<=0){const tr=trip(r.tripId),st=tr&&tr.stops[tr.idx];
        if(st&&st.kind==='pickup'&&r.short){const sh=r.short;r.stopLeft=0; // A5: điểm lấy chưa xếp đủ hàng
          if(sh.until!=null){if(S.simT>=sh.until){emit('info',`${locName(st.loc)} đã xếp đủ hàng, ${r.id} đi giao`);r.short=null;stopDone(r)}return}
          if(!sh.alertId){const i=raiseAlert(r,'PICKUP_SHORT',{remaining:sh.ids,cargo:'pickup',pickup:st.loc,prop:'WAIT_MORE',why:`hết thời gian xếp hàng mà ${sh.ids.map(id=>'ngăn '+(task(id)||{}).slot).join(', ')} chưa có hàng`});sh.alertId=i.id}return}
        stopDone(r)}}}
    else if(r.state==='idle'||r.state==='charging'){
      r.battery=Math.min(100,r.battery+(r.state==='charging'?0.05:0.02)*dt);
      if(r.state==='charging'&&r.battery>=90){r.state=settle(r,'idle');r.goCharge=false;r.station=null;if(r.state==='idle'){emit('info',`${r.id} sạc xong (${Math.round(r.battery)}%), sẵn sàng`);autoDraft(r)}}
      else if(r.state==='idle'&&!r.suspended){
        if(r.goCharge&&r.chgWait&&stationFor(r)){r.chgWait=false;sendHome(r)}
        else if(!r.goCharge&&r.battery<S.config.lowBat){r.goCharge=true;emit('warn',`${r.id} pin ${Math.round(r.battery)}%, tự về sạc (NSF-08)`);sendHome(r)}}}
  });
  // NSF-05: phát hiện mất kết nối (Last Will hoặc quá timeout)
  S.robots.forEach(r=>{if(!r.connected&&!r.incRaised&&S.simT-r.lastSeen>S.config.timeout){r.incRaised=true;raiseIncident(r,'DISCONNECTED')}});
  // NSF-04: lịch định kỳ
  S.schedules.forEach(s=>{if(!s.on)return;const t=toSec(s.time);if(t!==null&&S.simT-dt<t&&S.simT>=t)runSchedule(s,true)});
  S.schedules.forEach(s=>{if(s.waitingSince!=null&&!s.lateRaised){const r=schedRobot(s);if(r&&r.connected&&r.state==='idle'&&r.battery>=S.config.lowBat){s.waitingSince=null;runSchedule(s,true)}else if(S.simT-s.waitingSince>S.config.schedWait*60){s.lateRaised=true;S.incidents.push({id:'SC-'+String(seqInc++).padStart(3,'0'),robotId:r?r.id:'—',type:'SCHEDULE_LATE',time:S.simT,status:'open',remaining:[],proposal:{action:'NOTIFY'},sched:s.id});toast(`Lịch ${s.id} chờ quá ${S.config.schedWait} phút`,'crit','sc16')}}});
  tickOps();
}
/* ---- Quản trị robot: tạm ngưng, kích hoạt lại, xoá ---- */
const robotOpenInc=r=>S.incidents.some(i=>i.status==='open'&&i.robotId===r.id);
const robotRunning=r=>!!r.tripId||['moving','stopped','returning','fault'].includes(r.state);
function suspendRobot(id){const r=robot(id);if(!r||r.suspended)return;
  if(robotOpenInc(r)||r.state==='fault'){toast(`${r.id} đang có sự cố chưa xử lý. Operator cần xử lý trước khi tạm ngưng.`,'crit');return}
  r.suspended=true;
  if(robotRunning(r)){log('Hẹn tạm ngưng robot',`${r.id} · sau khi hoàn thành chuyến và về trạm`);toast(`${r.id} sẽ tạm ngưng sau khi về trạm`)}
  else{r.wasMaint=r.state==='maintenance';r.state='suspended';r.goCharge=false;r.wp=[];placeHome();log('Tạm ngưng robot',r.id);toast(`${r.id} đã tạm ngưng, không nhận việc mới`)}}
function resumeRobot(id){const r=robot(id);if(!r||!r.suspended)return;r.suspended=false;if(r.state==='suspended'){r.state=r.wasMaint?'maintenance':'idle';r.wasMaint=false;placeHome()}log('Kích hoạt lại robot',r.id);toast(`${r.id} đã kích hoạt lại`)}
function robotBlockers(r){const b=[];if(robotRunning(r))b.push('đang chạy chuyến');if(S.plan&&S.plan.trips.some(t=>t.robotId===r.id))b.push('đang nằm trong kế hoạch chờ phát lệnh');if(robotOpenInc(r))b.push('còn sự cố chưa xử lý');return b}
function retireRobot(id){const r=robot(id);if(!r)return false;const bl=robotBlockers(r);if(bl.length){toast(`Chưa xoá được ${id}: ${bl.join(', ')}`,'crit');return false}
  const s=robotStats(r);delete s.tasks;S.retired.push({id:r.id,type:r.type,floor:r.floor,home:r.home,note:r.note,since:r.since,retiredT:S.simT,by:S.user.name,snap:s});
  S.robots=S.robots.filter(x=>x.id!==id);if(S.selRobot===id)S.selRobot=null;
  log('Xoá robot',`${id} · giữ lại lịch sử và thống kê`);toast(`Đã xoá ${id} khỏi đội`);return true}
/* ---- Sự cố: phân loại, robot tự xử lý, trạng thái hàng, cử người giao tay ---- */
const SELF_TYPES=['OBSTACLE','CONGESTION','WRONG_WAY','MEET'];
const SELF_STEPS={OBSTACLE:['Chờ vật cản di chuyển','Thử lại','Đi vòng qua vật cản'],CONGESTION:['Chờ đường thông','Đi đường khác','Thử lại'],WRONG_WAY:['Dừng lại','Tính lại đường','Quay đầu đúng hướng'],MEET:['Dừng nhường đường','Chờ robot kia đi qua','Đi tiếp']};
const SELF_SEC=8,SELF_MAX=3;
// trạng thái robot theo FinalDB: INACTIVE, AVAILABLE, ON_TRIP, CHARGING, ERROR, MAINTENANCE + cờ IsConnected (tên hiển thị giữ tiếng Việt)
const DBRS=r=>{const s=r.state;if(s==='fault')return 'ERROR';if(s==='maintenance')return 'MAINTENANCE';if(s==='charging')return 'CHARGING';if(s==='suspended'||s==='waiting')return 'INACTIVE';if(s==='moving'||s==='stopped'||(s==='returning'&&r.tripId))return 'ON_TRIP';return 'AVAILABLE'};
function tl(i,text,who){(i.tl=i.tl||[]).push({t:S.simT,text,who:who||SYS})}
// hàng của chuyến đang chạy: onboard = đã lên robot, pickup = còn ở điểm lấy, route = chuyến định kỳ, none = không chở hàng
function cargoOf(r){
  const tr=trip(r.tripId);if(!tr)return {cargo:'none',remaining:[],tr:null,left:[]};
  if(tr.kind==='WASTE'||tr.kind==='CLEAN'){const left=tr.stops.filter(s=>!s.done).map(s=>s.loc);return {cargo:left.length?'route':'none',remaining:left.length&&tr.taskId?[tr.taskId]:[],tr,left}}
  const pk=tr.stops.find(s=>s.kind==='pickup');const remaining=tr.stops.filter(s=>s.kind==='drop'&&!s.done).flatMap(s=>s.taskIds).filter(id=>{const t=task(id);return t&&t.status!=='completed'&&t.status!=='failed'});
  return {cargo:remaining.length?(pk&&pk.done?'onboard':'pickup'):'none',remaining,tr,left:[],pickup:pk?pk.loc:null}}
function spare(r){ // robot thay thế: cùng loại, cùng tầng, đang rảnh, pin đủ
  if(S.sim&&S.sim.noSpare)return null;
  return S.robots.filter(x=>x.id!==r.id&&x.type===r.type&&x.floor===r.floor&&x.connected&&x.state==='idle'&&!x.suspended&&x.battery>=S.config.lowBat).sort((a,b)=>b.battery-a.battery)[0]||null}
function raiseIncident(r,type,opt){
  opt=opt||{};const c=cargoOf(r);
  const inc={id:'SC-'+String(seqInc++).padStart(3,'0'),robotId:r.id,type,time:S.simT,status:'open',phase:opt.self?'self':'decide',cat:catOf(type),asFault:!!opt.asFault,remaining:c.remaining,left:c.left,tripId:r.tripId,cargo:c.cargo,pickup:c.pickup||null,tl:[]};
  c.remaining.forEach(tid=>{const t=task(tid);if(t){t.incId=inc.id;t.awaitConfirm=false}});r.await=null;r.chgWait=false;
  S.incidents.push(inc);tl(inc,`Phát hiện: ${INC[type]} (${SEV[INC_SEV[type]]}), tạo cảnh báo`);
  mqtt(`rmms/v1/${r.id}/alert`,'← robot',{robotId:r.id,type,severity:INC_SEV[type].toUpperCase(),tripId:r.tripId||null,missionIds:c.remaining});
  if(opt.self){r.selfFix={incId:inc.id,left:SELF_SEC,tries:0,okAt:opt.self==='ok'?2:99};r.speedNow=0;tl(inc,`${r.id} dừng lại và tự xử lý (tối đa ${SELF_MAX} lần)`);log('Cảnh báo',`${inc.id} ${r.id} ${INC[type].toLowerCase()} · robot tự xử lý`,SYS);ftoast(r,`${r.id}: ${INC[type].toLowerCase()}, robot đang tự xử lý`,'','sc16')}
  else{inc.proposal=propose(inc);tl(inc,`Policy đề xuất: ${ACT[inc.proposal.action]}${inc.proposal.target?' → '+inc.proposal.target:''}`);log('Sự cố',`${inc.id} ${r.id} ${INC[type].toLowerCase()}`,SYS);ftoast(r,`Sự cố ${inc.id}: ${r.id}, ${INC[type].toLowerCase()}`,'crit','sc16');postPropose(inc)}
  return inc}
function selfTick(r,dt){
  const f=r.selfFix,i=S.incidents.find(x=>x.id===f.incId);if(!i||i.status!=='open'){r.selfFix=null;return}
  r.speedNow=0;f.left-=dt;if(f.left>0)return;
  f.tries++;const step=SELF_STEPS[i.type][Math.min(f.tries-1,2)];
  if(f.tries>=f.okAt){r.selfFix=null;i.status='resolved';i.phase='done';i.by=SYS;i.resolvedT=S.simT;i.selfOk=true;
    i.resolution=`${r.id} tự xử lý thành công sau ${f.tries} lần (${step.toLowerCase()}), tiếp tục chuyến`;tl(i,`Lần ${f.tries}/${SELF_MAX}: ${step} → thành công, tiếp tục chuyến`);
    log('Robot tự xử lý',`${i.id} · ${i.resolution}`,SYS);ftoast(r,`${r.id} đã tự vượt qua: ${INC[i.type].toLowerCase()}`);return}
  tl(i,`Lần ${f.tries}/${SELF_MAX}: ${step} → chưa được`);
  if(f.tries>=SELF_MAX){r.selfFix=null;r.state='fault';r.wp=[];r.speedNow=0;const c=cargoOf(r);i.selfFailed=true;i.remaining=c.remaining;i.left=c.left;i.cargo=c.cargo;i.pickup=c.pickup||null;
    c.remaining.forEach(tid=>{const t=task(tid);if(t)t.incId=i.id});i.phase='decide';i.proposal=propose(i);
    tl(i,'Robot không tự xử lý được: dừng nhiệm vụ, robot ở trạng thái ERROR, đứng yên tại chỗ, chờ Operator');tl(i,`Policy đề xuất: ${ACT[i.proposal.action]}${i.proposal.target?' → '+i.proposal.target:''}`);
    log('Sự cố',`${i.id} ${r.id} không tự xử lý được (${INC[i.type].toLowerCase()})`,SYS);ftoast(r,`${r.id} bị chặn, cần Operator xử lý (${i.id})`,'crit','sc16');postPropose(i)}
  else f.left=SELF_SEC}
function propose(inc){ // theo tài liệu 05/11: B1 (hàng ở điểm lấy), B2 (hàng trên robot), B4/B5/B6 chờ Operator
  const r=robot(inc.robotId);if(!r)return {action:'NOTIFY'};
  if(inc.type==='DISCONNECTED'&&!inc.asFault)return {action:'WAIT_CONN'};
  if(inc.type==='LOW_BATTERY'&&!inc.asFault)return {action:'NOTIFY'};
  if(inc.type==='NO_ROUTE'&&!inc.asFault)return {action:'RESUME'};
  if(inc.cargo==='none')return inc.type==='LOW_BATTERY'?{action:'CHARGE'}:{action:'MAINTENANCE'};
  if(inc.cargo==='onboard')return {action:'HUMAN'};
  const c=spare(r);
  if(c)return {action:'REASSIGN',target:c.id};
  return inc.cargo==='route'?{action:'HUMAN'}:{action:'REQUEUE'};
}
function robotAfter(r,dest){ // sau xử lý: bảo trì hoặc về sạc
  if(dest==='CHARGE'){r.goCharge=true;r.chgWait=false;if(r.connected)sendHome(r)}
  else{r.maintPending=true;r.goCharge=false;r.chgWait=false;r.target=null;if(r.connected){r.state=settle(r,'maintenance');if(r.state==='suspended')r.wasMaint=true;placeHome()}}}
function resolve(inc,action,reason,opt){
  opt=opt||{};const r=robot(inc.robotId);const old=trip(inc.tripId);const who=opt.sys?SYS:(S.user?S.user.name:'Operator');
  const cutTrip=()=>{if(old){old.status=inc.cargo==='none'?'done':'transferred';old.end=S.simT}r.tripId=null;r.await=null};
  if(action==='HUMAN'){ // cử Operator đến tận nơi: chưa đóng sự cố, chờ xác nhận đã giao tay
    const mode=inc.type==='WRONG_SLOT'?'fix':inc.cargo==='onboard'?'deliver':inc.cargo==='pickup'?'pickup':'route';
    inc.phase='human';inc.human={name:opt.name,startT:S.simT,mode};inc.remaining.forEach(tid=>{const t=task(tid);if(t){t.status='in_progress';t.humanBy=opt.name}});
    tl(inc,`${who} cử ${opt.name} ${mode==='deliver'?'tới chỗ robot, lấy hàng trong robot và giao các điểm còn lại bằng tay':mode==='pickup'?'tới điểm lấy hàng, lấy hàng và giao tay':mode==='fix'?'gọi khoa xác nhận rồi mang hàng bị lấy nhầm giao bù cho đúng khoa':'tới làm nốt các điểm còn lại của chuyến định kỳ'}`,who);
    log('Cử Operator xử lý sự cố',`${inc.id} · ${opt.name} · ${mode==='deliver'?'giao tay (hàng trên robot)':mode==='pickup'?'lấy hàng ở điểm lấy rồi giao tay':mode==='fix'?'giao bù hàng lấy nhầm':'làm nốt chuyến định kỳ'}`);toast(`Đã cử ${opt.name} tới xử lý ${inc.id}`);return}
  if(action==='HUMAN_DONE'&&inc.type==='WRONG_SLOT'){inc.remaining.forEach(tid=>{const t=task(tid);if(t){t.status='completed';t.doneT=S.simT;t.byHuman=inc.human.name;t.humanBy=null;t.awaitConfirm=false}});
    inc.resolution=`${inc.human.name} đã giao bù ${inc.remaining.join(', ')} cho đúng khoa (COMPLETED_BY_HUMAN)`;tl(inc,`${who} xác nhận đã giao bù xong`,who);inc.status='resolved';inc.phase='done';inc.by=who;inc.resolvedT=S.simT;log('Xử lý cảnh báo',`${inc.id} · ${inc.resolution}`);toast(`Đã xử lý ${inc.id}`);return}
  if(action==='HUMAN_DONE'){
    const n=inc.remaining.length||(inc.left||[]).length;
    inc.remaining.forEach(tid=>{const t=task(tid);if(t){t.status='completed';t.doneT=S.simT;t.byHuman=inc.human.name;t.humanBy=null}});
    if(old){old.stops.forEach(s=>{if(!s.done){s.done=true;s.doneT=S.simT;s.byHuman=true}});S.tasks.forEach(t=>{if(t.tripId===old.id&&t.onboard){t.onboard=false;t.returnedT=S.simT}})}
    cutTrip();robotAfter(r,opt.after);
    inc.resolution=`${inc.human.name} đã ${inc.human.mode==='route'?'làm nốt chuyến định kỳ':'giao tay '+n+' điểm'} (COMPLETED_BY_HUMAN), thu hồi hàng còn sót trong ${r.id}; ${r.id} ${opt.after==='CHARGE'?'về sạc':'chuyển sang bảo trì'}`;
    tl(inc,`${who} xác nhận đã giao tay xong; robot ${opt.after==='CHARGE'?'về sạc':'chuyển sang bảo trì'}`,who)}
  if(action==='RESUME'){
    if(old&&r.connected){r.state='moving';r.wp=[];startLeg(r)}else if(r.connected)sendHome(r);
    inc.resolution=`Operator xác nhận đã gỡ ${INC[inc.type].toLowerCase()}, ${r.id} tiếp tục chuyến`;tl(inc,'Operator xác nhận đã xử lý tại chỗ, robot tiếp tục chuyến',who)}
  if(action==='REASSIGN'){const tgt=robot(inc.proposal.target);const id=nextTrip();
    if(inc.cargo==='route'){const ts=inc.remaining.map(task);
      S.trips.push({id,robotId:tgt.id,kind:old.kind,stops:inc.left.map(l=>({loc:l,kind:'visit',taskIds:[],done:false})),idx:0,status:'active',batchId:old.batchId,start:S.simT,taskId:old.taskId});
      ts.forEach(t=>{t.robotId=tgt.id;t.incId=null});inc.resolution=`${tgt.id} làm nốt ${inc.left.length} điểm còn lại; ${r.id} chuyển sang bảo trì`}
    else{const ts=inc.remaining.map(task);const pickup=pickupOf(ts[0].type,ts[0].floor);const ordered=bestSeq(tgt,ts).seq;
      S.trips.push({id,robotId:tgt.id,kind:'REASSIGN',stops:mkStops(pickup.code,ordered.map(t=>t.id)),idx:0,status:'active',batchId:old?old.batchId:'',start:S.simT});
      ordered.forEach((t,k)=>{t.slot=k+1;t.status='assigned';t.robotId=tgt.id;t.tripId=id});inc.resolution=`Giao lại cả chuyến (${ts.length} điểm) cho ${tgt.id}, robot thay thế lấy lại hàng ở ${pickup.name}; ${r.id} chuyển sang bảo trì`}
    tgt.tripId=id;startLeg(tgt);const b=S.batches.find(b=>b.id===(old&&old.batchId));if(b&&b.tripIds)b.tripIds.push(id);cutTrip();robotAfter(r,'MAINT');tl(inc,`${who} giao lại cho ${tgt.id}`,who)}
  if(action==='REQUEUE'){inc.remaining.forEach(tid=>{const t=task(tid);t.status='pending';t.requeued=true;if(t.priority==='NORMAL')t.priority='HIGH';t.robotId=null;t.tripId=null});inc.resolution=`${inc.remaining.length} điểm về hàng đợi với ưu tiên cao (RESCHEDULED), chờ robot cùng loại rảnh`;cutTrip();robotAfter(r,'MAINT');tl(inc,`${who} đưa về hàng đợi`,who);if(!S.plan){const p=draftPlan('Tự soạn vì có đơn được trả về');if(p.trips.length)tl(inc,'Hệ thống tự soạn kế hoạch cho các đơn vừa trả về, chờ Operator phát lệnh',SYS)}}
  if(action==='FAIL'){inc.remaining.forEach(tid=>{const t=task(tid);t.status='failed';t.failReason=reason;t.doneT=S.simT});inc.resolution=`Đánh dấu thất bại: ${reason}`;cutTrip();robotAfter(r,'MAINT');tl(inc,`${who} đánh dấu thất bại: ${reason}`,who)}
  if(action==='CHARGE'){cutTrip();robotAfter(r,'CHARGE');inc.resolution='Gửi robot về trạm sạc';tl(inc,`${who} gửi robot về sạc`,who)}
  if(action==='MAINTENANCE'){cutTrip();robotAfter(r,'MAINT');inc.resolution='Gửi robot đi bảo trì';tl(inc,`${who} gửi robot đi bảo trì`,who)}
  if(action==='NOTIFY'){inc.resolution='Operator đã ghi nhận';tl(inc,`${who} ghi nhận`,who)}
  inc.status='resolved';inc.phase='done';inc.by=opt.sys?SYS:(S.user?S.user.name:SYS);inc.resolvedT=S.simT;log('Xử lý sự cố',`${inc.id} · ${inc.resolution}`,inc.by);toast(opt.sys?`${inc.id}: ${inc.resolution}`:`Đã xử lý ${inc.id}`);
}
/* ---- v8: cảnh báo và sự cố theo tài liệu “Sự cố và luồng xử lý” 05/11/2026 ---- */
const A1_GRACE=120,DEPART_X=15; // A1: thời gian chờ Operator chọn; A2: robot tự đi sau X giây khi ngăn trống mà không ai bấm nút
const MIS_T=['NOT_RECEIVED','WRONG_SLOT','PICKUP_SHORT'],SYS_T=['AI_DOWN','SCHEDULE_LATE','BROKER_DOWN'];
const catOf=t=>MIS_T.includes(t)?'MISSION':SYS_T.includes(t)?'SYSTEM':'ROBOT';
const CAT={ROBOT:'Robot',MISSION:'Nhiệm vụ',SYSTEM:'Hệ thống'};
const DOCST={ok:['Đã có hướng','ok'],part:['Có hướng, còn chỗ chờ chốt','warn'],prop:['Đề xuất, chờ chốt','acc'],none:['Chưa có hướng','crit']};
function docOf(i){const t=i.type,b=i.cargo==='onboard'?'B2':'B1';
  if(t==='NOT_RECEIVED')return ['A1','part'];if(t==='WRONG_SLOT')return ['A4','prop'];if(t==='PICKUP_SHORT')return ['A5','prop'];
  if(t==='MEET')return ['B7','none'];if(t==='BROKER_DOWN')return ['E4','none'];
  if(SELF_TYPES.includes(t))return i.selfFailed?['B3 → '+b,'ok']:['B3','ok'];if(t==='NO_ROUTE')return i.asFault?['B4 → '+b,'prop']:['B4','prop'];
  if(t==='DISCONNECTED')return i.asFault?['B5 → '+b,'none']:['B5','none'];if(t==='LOW_BATTERY')return i.asFault?['B6 → '+b,'none']:['B6','none'];
  if(t==='FAULT')return [i.cargo==='none'?'B1':b,'ok'];if(t==='SCHEDULE_LATE')return ['E1','none'];if(t==='AI_DOWN')return ['E3','none'];return ['—','none']}
const docChip=i=>{const [c,s]=docOf(i),[x,k]=DOCST[s];return `<span class="chip plain mono" title="Mã tình huống trong tài liệu 05/11">${c}</span><span class="chip ${k} plain" title="Trạng thái trong tài liệu 05/11">${x}</span>`};
const DOC_NOTE={A1:'Đề xuất chưa chốt: cho huỷ sau khi hàng về kho; thất bại 2 lần thì không tự giao lại.',A4:'Đề xuất, chờ nhóm chốt.',A5:'Đề xuất, chờ nhóm chốt.',B4:'Đề xuất, chờ nhóm chốt.',B5:'Chưa chốt: mất kết nối bao lâu thì coi như robot hỏng để chuyển sang B1/B2. Prototype để Operator tự chọn.',B6:'Chưa chốt ngưỡng pin và cách xử lý. Đề xuất cũ: dưới 10% thì coi là sự cố.',E1:'Chưa có hướng.',B7:'Chưa có luật, đã gác từ 31/10. Prototype cho robot đến sau dừng chờ rồi đi tiếp.',E4:'Chưa có hướng. Prototype: Operator xác nhận broker chạy lại thì robot kết nối lại.',E3:'Chưa có hướng. Phương án dự phòng đã bị bỏ khỏi Design Brief vì FinalV2 không có.'};
function actLabel(i,a){if(i.type==='WRONG_SLOT'&&a==='HUMAN')return 'Cử người mang hàng giao bù cho đúng khoa';if(i.type==='NOT_RECEIVED'&&a==='WAIT_MORE')return 'Chờ thêm 2 phút (robot đứng chờ tiếp)';if(i.type==='PICKUP_SHORT'&&a==='WAIT_MORE')return 'Chờ thêm (kho xếp nốt hàng)';return ACT[a]}
// cảnh báo không dừng robot (nhiệm vụ, pin yếu): robot vẫn đứng hoặc chạy như cũ
function raiseAlert(r,type,o){o=o||{};
  const inc={id:'SC-'+String(seqInc++).padStart(3,'0'),robotId:r?r.id:'—',type,time:S.simT,status:'open',phase:'decide',remaining:o.remaining||[],left:[],tripId:r?r.tripId:null,cargo:o.cargo||'none',pickup:o.pickup||null,tl:[],cat:catOf(type),stopLoc:o.stopLoc||null};
  inc.proposal={action:o.prop||'NOTIFY'};S.incidents.push(inc);tl(inc,`Phát hiện: ${INC[type]}${o.why?' · '+o.why:''}`);tl(inc,`Đề xuất: ${actLabel(inc,inc.proposal.action)}`);
  log('Cảnh báo',`${inc.id} ${r?r.id+' ':''}${INC[type].toLowerCase()}`,SYS);ftoast(r,`${inc.id}: ${INC[type]}${r?' · '+r.id:''}`,INC_SEV[type]==='crit'?'crit':'','sc16');
  mqtt(`rmms/v1/${r?r.id:'system'}/alert`,'← robot',{robotId:r?r.id:null,type,severity:(INC_SEV[type]||'warn').toUpperCase(),missionIds:inc.remaining});return inc}
function closeInc(i,text,sys){i.status='resolved';i.phase='done';i.resolution=text;i.by=sys?SYS:(S.user?S.user.name:'Operator');i.resolvedT=S.simT;tl(i,text,i.by);log('Xử lý cảnh báo',`${i.id} · ${text}`,i.by)}
// B1: hàng còn ở điểm lấy và có robot cùng loại rảnh thì hệ thống tự giao cả chuyến, không chờ Operator
function postPropose(i){if(i.status==='open'&&i.proposal&&i.proposal.action==='REASSIGN'&&i.cargo==='pickup'){tl(i,'B1: còn robot cùng loại rảnh, hệ thống tự giao cả chuyến cho robot đó, chạy lại từ điểm lấy');resolve(i,'REASSIGN',null,{sys:true})}}
// B4/B5/B6: Operator chọn xử lý như robot hỏng
function asFault(i){const r=robot(i.robotId);i.asFault=true;i.phase='decide';
  if(r){r.state='fault';r.wp=[];r.speedNow=0;r.await=null}
  const c=r?cargoOf(r):{cargo:'none',remaining:[],left:[]};i.remaining=c.remaining;i.left=c.left;i.cargo=c.cargo;i.pickup=c.pickup||null;i.tripId=r?r.tripId:i.tripId;
  c.remaining.forEach(tid=>{const t=task(tid);if(t){t.incId=i.id;t.awaitConfirm=false}});
  i.proposal=propose(i);tl(i,`${S.user?S.user.name:'Operator'} chọn xử lý như robot hỏng (${i.cargo==='onboard'?'B2: hàng đã lên robot':i.cargo==='pickup'?'B1: hàng còn ở điểm lấy':'không chở hàng'})`,S.user?S.user.name:null);
  tl(i,`Đề xuất: ${actLabel(i,i.proposal.action)}${i.proposal.target?' → '+i.proposal.target:''}`);postPropose(i)}
// A5: đi với phần đã có, đơn thiếu về hàng chờ
function goPartial(r,i){const sh=r.short;const tr=trip(r.tripId);if(!sh||!tr)return;const miss=sh.ids;
  miss.forEach(id=>{const t=task(id);if(t){t.status='pending';t.requeued=true;t.robotId=null;t.tripId=null;t.slot=null;t.relT=null}});
  tr.stops.forEach(s=>{s.taskIds=s.taskIds.filter(id=>!miss.includes(id))});tr.stops=tr.stops.filter((s,k)=>k<=tr.idx||s.taskIds.length);
  r.short=null;emit('warn',`${r.id} rời ${locName(tr.stops[tr.idx].loc)} với phần hàng đã có; ${miss.join(', ')} về hàng chờ (RESCHEDULED)`);stopDone(r)}
const simBtn=t=>{const n=parseInt(String(t.id).replace(/\D/g,''),10)||0;return n%5!==0}; // A2: cứ 5 ngăn có 1 ngăn khoa lấy hàng mà quên bấm nút
function runSchedule(s,auto){
  const m=MTYPE[s.type];
  if(!m||!m.enabled){s.last=`${hhmm(S.simT)} · không chạy (loại nhiệm vụ đang tắt)`;if(!auto)toast(`Loại “${m?m.name:s.type}” đang tắt, lịch ${s.id} không chạy`,'crit');return}
  const r=schedRobot(s);
  if(!r||!r.connected||r.state!=='idle'||r.battery<S.config.lowBat){if(s.waitingSince==null){s.waitingSince=S.simT;s.lateRaised=false;s.last=`${hhmm(S.simT)} · chờ robot (tối đa ${S.config.schedWait} phút)`;toast(`Lịch ${s.id}: ${r?r.id:'robot'} chưa sẵn sàng, chờ tối đa ${S.config.schedWait} phút`)}return}
  const kind=s.type==='WASTE_COLLECTION'?'WASTE_POINT':'CORRIDOR';
  const pts=S.locs.filter(l=>l.floor===s.floor&&l.kind===kind).sort((a,b)=>a.x-b.x);
  if(s.type==='WASTE_COLLECTION'){const ws=S.locs.find(l=>l.floor===s.floor&&l.kind==='WASTE_STATION');if(ws)pts.push(ws)}
  if(!pts.length){s.last=`${hhmm(S.simT)} · không chạy (tầng chưa có điểm đi qua)`;toast(`Lịch ${s.id}: tầng ${s.floor} chưa có điểm ${s.type==='WASTE_COLLECTION'?'gom rác':'hành lang'}`,'crit');return}
  const tid='NV-0'+(seqTask++);S.tasks.push({id:tid,batchId:s.id,type:s.type,floor:s.floor,dest:pts[pts.length-1].code,priority:'NORMAL',deadline:'',note:'Từ lịch '+s.id,status:'in_progress',createdT:S.simT,relT:S.simT,robotId:r.id,requeued:false});
  const id=nextTrip();S.trips.push({id,robotId:r.id,kind:s.type==='WASTE_COLLECTION'?'WASTE':'CLEAN',stops:pts.map(p=>({loc:p.code,kind:'visit',taskIds:[],done:false})),idx:0,status:'active',batchId:s.id,start:S.simT,taskId:tid});
  r.tripId=id;startLeg(r);s.last=`${hhmm(S.simT)} · đang chạy`;s.waitingSince=null;
  log('Chạy lịch định kỳ',`${s.id} · ${r.id} · ${pts.length} điểm`,'Hệ thống');toast(`${auto?'Tới giờ':'Chạy thử'}: ${r.id} bắt đầu ${m.name.toLowerCase()} ${s.floor}`);
}

/* ================= BẢN ĐỒ SVG ================= */
function kindFill(k){return {PHARMACY:'var(--r-med)',STORAGE:'var(--r-sup)',SPECIMEN:'var(--r-spec)',WASTE_STATION:'var(--r-waste)'}[k]}
function mapSVG(floor,o={}){
  const f=S.floors.find(x=>x.code===floor);
  if(!f)return `<svg viewBox="0 0 1000 440" role="img" aria-label="Không có bản đồ"><rect width="1000" height="440" fill="var(--surface)"/><text x="500" y="226" text-anchor="middle" font-size="14" fill="var(--muted)">Tầng này không còn tồn tại</text></svg>`;
  const L=S.locs.filter(l=>l.floor===floor);
  let s=`<svg viewBox="0 0 1000 440" ${o.place?'data-place="1"':''} role="img" aria-label="Bản đồ ${esc(f.name)}" style="${o.place&&S.placing?'cursor:crosshair':''}">`;
  s+=`<rect x="0" y="0" width="1000" height="440" fill="var(--surface)"/>`;
  if(f.bg)s+=`<image href="${f.bg}" x="0" y="0" width="1000" height="440" preserveAspectRatio="xMidYMid slice" opacity=".35"/>`;
  s+=`<rect x="16" y="200" width="968" height="40" rx="4" fill="var(--bg)" stroke="var(--line)"/>`;
  s+=`<text x="500" y="224" text-anchor="middle" font-size="11" fill="var(--muted)" letter-spacing="3">HÀNH LANG ${esc(floor)}</text>`;
  L.filter(l=>l.rw).forEach(l=>{const kf=kindFill(l.kind);
    s+=`<rect x="${l.rx}" y="${l.ry}" width="${l.rw}" height="${l.rh}" rx="6" fill="${kf?`color-mix(in srgb, ${kf} 13%, var(--surface))`:'var(--surface-2)'}" stroke="${kf||'var(--line)'}" stroke-width="${kf?1.5:1}"/>`;
    s+=`<rect x="${l.x-16}" y="${l.ry<200?186:240}" width="32" height="14" fill="var(--bg)"/>`;
    const ty=l.ry<200?l.ry+22:l.ry+l.rh-28;
    s+=`<text x="${l.rx+10}" y="${ty}" font-size="${l.name.length>17?11.5:13}" font-weight="600" fill="var(--fg)">${esc(l.name)}</text>`;
    s+=`<text x="${l.rx+10}" y="${ty+15}" font-size="10" fill="var(--muted)" font-family="var(--font-mono)">${esc(l.code)}</text>`;
    if(o.highlight&&o.highlight.includes(l.code))s+=`<rect x="${l.rx}" y="${l.ry}" width="${l.rw}" height="${l.rh}" rx="6" fill="none" stroke="var(--accent)" stroke-width="3" stroke-dasharray="6 4"/>`;
  });
  L.filter(l=>!l.rw).forEach(l=>{
    if(l.kind==='CHARGER'||l.kind==='CLEAN_STATION')s+=`<rect x="${l.x-9}" y="${l.y-9}" width="18" height="18" rx="3" transform="rotate(45 ${l.x} ${l.y})" fill="none" stroke="var(--ok)" stroke-width="1.5"/>`;
    else if(l.kind==='WASTE_POINT')s+=`<circle cx="${l.x}" cy="${l.y}" r="5" fill="var(--r-waste)" opacity=".75"/>`;
    else if(l.kind==='CORRIDOR')s+=`<line x1="${l.x}" y1="${CORR_Y-12}" x2="${l.x}" y2="${CORR_Y+12}" stroke="var(--r-clean)" stroke-width="2" opacity=".6"/>`;
    else s+=`<rect x="${l.x-7}" y="${l.y-7}" width="14" height="14" rx="3" fill="${kindFill(l.kind)||'var(--muted)'}" opacity=".9" stroke="var(--surface)" stroke-width="2"/><text x="${l.x+11}" y="${l.y+4}" font-size="10.5" font-weight="600" fill="var(--fg)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${esc(l.name)}</text>`;
    if(o.labels&&['CHARGER','CLEAN_STATION','WASTE_POINT','CORRIDOR'].includes(l.kind)){const edge=l.x>930;s+=`<text x="${edge?l.x-10:l.x+8}" y="${l.y-8}" ${edge?'text-anchor="end"':''} font-size="9" fill="var(--muted)" font-family="var(--font-mono)">${esc(l.code.replace(floor+'-',''))}</text>`}
  });
  if(o.graph!==false&&S.showGraph){const G=graphOf(floor);
    G.edges.forEach(([a,b])=>{s+=`<line x1="${G.n[a].x}" y1="${G.n[a].y}" x2="${G.n[b].x}" y2="${G.n[b].y}" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="4 3" opacity=".7"/>`});
    Object.values(G.n).forEach(n=>{s+=`<circle cx="${n.x}" cy="${n.y}" r="${n.real?3.2:2.4}" fill="${n.real?'var(--accent)':'var(--surface)'}" stroke="var(--accent)" stroke-width="1.2"/>`})}
  if(o.robots!==false){
    // trạm sạc: đang sạc / số cổng
    L.filter(isStation).forEach(l=>{const n=chargingAt(l.code).length,p=stPorts(l),full=n>=p;
      s+=`<g><rect x="${l.x-17}" y="${l.y-33}" width="34" height="13" rx="6.5" fill="${full?'var(--warn)':n?'var(--ok-soft)':'var(--surface)'}" stroke="${full?'var(--warn)':'var(--ok)'}" stroke-width="1"/><text x="${l.x}" y="${l.y-23}" text-anchor="middle" font-size="9" font-weight="700" fill="${full?'#fff':'var(--fg)'}">${n}/${p}</text></g>`});
    // hành trình còn lại; robot đang có sự cố thì vẽ đỏ, chấm thưa
    S.robots.filter(r=>r.floor===floor).forEach(r=>{const c=RTYPE[r.type].color,tr=trip(r.tripId);
      const inc=S.incidents.find(i=>i.robotId===r.id&&i.status==='open'&&i.tripId===r.tripId);
      const live=tr&&r.connected&&(r.state==='moving'||r.state==='stopped'),stuck=!!(tr&&inc&&tr.status==='active'&&tr.stops[tr.idx]);
      if(live||stuck){const col=stuck?'var(--crit)':c;let pts=[{x:r.x,y:r.y},...r.wp];let cur=r.wp.length?r.wp[r.wp.length-1]:{x:r.x,y:r.y};
        if(stuck&&!r.wp.length&&r.state!=='stopped'){const p0=stopPoint(loc(tr.stops[tr.idx].loc));pathPts({x:r.x,y:r.y},p0).forEach(q=>pts.push(q));cur=p0}
        tr.stops.slice(tr.idx+1).forEach(st=>{const p=stopPoint(loc(st.loc));pathPts(cur,p).forEach(q=>pts.push(q));cur=p});
        s+=`<polyline points="${pts.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ')}" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="${stuck?'2 6':'5 5'}" stroke-linecap="round" opacity=".6"/>`;
        tr.stops.slice(tr.idx).forEach((st,i)=>{const p=stopPoint(loc(st.loc));s+=`<circle cx="${p.x}" cy="${p.y}" r="8" fill="var(--surface)" stroke="${col}" stroke-width="1.5"/><text x="${p.x}" y="${p.y+3.5}" text-anchor="middle" font-size="9" font-weight="700" fill="${col}">${tr.idx+i+1}</text>`})}
    });
    S.robots.filter(r=>r.floor===floor).forEach(r=>{const c=RTYPE[r.type].color;const off=!r.connected,sus=!off&&r.state==='suspended';const sel=S.selRobot===r.id;
      const inc=S.incidents.find(i=>i.robotId===r.id&&i.status==='open'),aw=!!(r.await&&r.state==='stopped');
      const ph=inc?(inc.phase||'decide'):null,pc=ph==='self'?'var(--warn)':ph==='human'?'var(--accent)':'var(--crit)';
      s+=`<g class="robot-g" data-act="robot" data-id="${r.id}" transform="translate(${r.x.toFixed(1)} ${r.y.toFixed(1)})">`;
      if(sel)s+=`<circle r="18" fill="${c}" opacity=".18"/>`;
      if(inc)s+=`<circle r="21" fill="${pc}" opacity=".13"/><circle r="17" fill="none" stroke="${pc}" stroke-width="2.5" ${ph==='self'?'stroke-dasharray="4 3"':ph==='human'?'stroke-dasharray="1 5" stroke-linecap="round"':''}/>`;
      else if(off)s+=`<circle r="16" fill="none" stroke="var(--crit)" stroke-width="2" stroke-dasharray="3 3"/>`;
      else if(aw)s+=`<circle r="16" fill="none" stroke="var(--warn)" stroke-width="2.5" stroke-dasharray="6 3"/>`;
      else if(r.battery<S.config.lowBat)s+=`<circle r="15" fill="none" stroke="var(--warn)" stroke-width="2"/>`;
      s+=`<circle r="11" fill="${off?'var(--surface-2)':sus?'var(--pause)':c}" stroke="var(--surface)" stroke-width="2.5"/>`;
      if(sus)s+=`<rect x="-3.5" y="-4.5" width="2.6" height="9" rx=".8" fill="#fff"/><rect x="0.9" y="-4.5" width="2.6" height="9" rx=".8" fill="#fff"/>`;
      else if(off)s+=`<path d="M-3.5,-3.5L3.5,3.5M3.5,-3.5L-3.5,3.5" stroke="var(--crit)" stroke-width="2" stroke-linecap="round"/>`;
      else if(inc)s+=`<text y="4.6" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">!</text>`;
      else if(r.state==='charging')s+=`<path d="M1.6,-6.6L-4,1.2H-0.4L-1.6,6.6L4,-1.2H0.4Z" fill="#fff"/>`;
      else if(r.state==='maintenance')s+=`<text y="3.8" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">M</text>`;
      s+=`<text y="27" text-anchor="middle" font-size="10" font-weight="600" fill="var(--fg)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${r.id}</text>`;
      if(aw)s+=`<text y="38" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--warn)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">chờ lấy hàng ${mmss(r.stopLeft)}</text>`;
      else if(r.chgWait&&r.state==='idle')s+=`<text y="38" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--warn)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">chờ cổng sạc</text>`;
      if(inc){const lab=`${inc.id} · ${ph==='self'?'tự xử lý':ph==='human'?'giao tay':'chờ Operator'}`,w=lab.length*5.3+14;
        s+=`<g transform="translate(0 -30)"><rect x="${-w/2}" y="-8" width="${w}" height="16" rx="8" fill="${pc}"/><text y="3.6" text-anchor="middle" font-size="9.5" font-weight="700" fill="#fff">${lab}</text></g>`}
      s+='</g>';
    });
    // Operator được cử tới xử lý sự cố
    S.incidents.filter(i=>i.status==='open'&&i.phase==='human'&&i.human).forEach(i=>{const r=robot(i.robotId);if(!r||r.floor!==floor)return;
      let p={x:r.x,y:r.y};if(i.human.mode==='pickup'&&i.pickup){const l=loc(i.pickup);if(l&&l.floor===floor)p={x:l.x,y:l.y}}
      const nm=String(i.human.name||'').split(' ').pop();
      s+=`<g transform="translate(${(p.x+24).toFixed(1)} ${(p.y-6).toFixed(1)})"><circle r="10" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/><circle cy="-2.8" r="2.6" fill="var(--accent-fg)"/><path d="M-5,5.2Q0,-1 5,5.2Z" fill="var(--accent-fg)"/><text y="23" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--accent)" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${esc(nm)}</text></g>`});
  }
  s+='</svg>';return s;
}
const legend = live => `<div class="legend">${Object.entries(RTYPE).map(([k,v])=>`<span><i style="width:10px;height:10px;border-radius:50%;background:${v.color};display:inline-block"></i>${esc(v.name)}</span>`).join('')}<span>◇ trạm sạc${live?' (số robot đang sạc / số cổng)':''}</span><span>● điểm gom rác</span><span>| đoạn hành lang lau</span><span>⏸ tạm ngưng</span><span style="color:var(--crit)">× mất kết nối</span>${live?'<span style="color:var(--crit)">◯ ! sự cố chờ Operator</span><span style="color:var(--warn)">◌ tự xử lý / chờ khoa lấy hàng</span><span style="color:var(--accent)">◌ Operator đang giao tay</span>':''}</div>`;

/* ================= MÀN HÌNH ================= */
const SCREENS = {
  sc00:{code:'SC-00',t:'Bản đồ màn hình',roles:['op','sup','admin'],uc:[],br:[]},
  sc02:{code:'SC-02',t:'Người dùng & vai trò',roles:['admin'],uc:['UC-02'],br:['BR-30']},
  sc03:{code:'SC-03',t:'Tầng & bản đồ',roles:['admin'],uc:['UC-03'],br:['BR-28']},
  sc04:{code:'SC-04',t:'Vị trí & điểm dừng',roles:['admin'],uc:['UC-04'],br:['BR-04','BR-27','BR-28']},
  sc05:{code:'SC-05',t:'Robot',roles:['admin'],uc:['UC-05'],br:['BR-11','BR-27','BR-29']},
  sc06:{code:'SC-06',t:'Loại nhiệm vụ & luật',roles:['admin'],uc:['UC-06'],br:['BR-04','BR-06','BR-07','BR-11','BR-16','BR-21','BR-26','BR-28','BR-31','BR-34']},
  sc07:{code:'SC-07',t:'Nhật ký hoạt động',roles:['admin','sup'],uc:['UC-07'],br:[]},
  sc08:{code:'SC-08',t:'Danh mục hàng',roles:['admin'],uc:['UC-06'],br:['BR-28','BR-34']},
  sc10:{code:'SC-10',t:'Tạo nhiệm vụ',roles:['op'],uc:['UC-08','UC-09'],br:['BR-01','BR-03','BR-04','BR-05','BR-34'],nsf:['NSF-01']},
  sc11:{code:'SC-11',t:'Điều phối',roles:['op'],uc:['UC-10','UC-11','UC-12'],br:['BR-07','BR-08','BR-10','BR-11','BR-12','BR-13','BR-14','BR-15'],nsf:['NSF-02','NSF-03']},
  sc12:{code:'SC-12',t:'Hàng chờ',roles:['op','sup'],uc:['UC-13'],br:['BR-02','BR-09','BR-14','BR-32']},
  sc13:{code:'SC-13',t:'Bản đồ trực tiếp',roles:['op','sup'],uc:['UC-14','UC-22'],br:['BR-31','BR-32'],nsf:['NSF-05','NSF-07']},
  sc14:{code:'SC-14',t:'Chi tiết robot',roles:['op','sup'],uc:['UC-15','UC-18'],br:['BR-18','BR-26','BR-30'],nsf:['NSF-08']},
  sc15:{code:'SC-15',t:'Lịch định kỳ',roles:['op','sup'],uc:['UC-16'],br:['BR-19','BR-20','BR-21'],nsf:['NSF-04']},
  sc16:{code:'SC-16',t:'Cảnh báo & sự cố',roles:['op','sup'],uc:['UC-17','UC-18'],br:['BR-22','BR-23','BR-24','BR-25'],nsf:['NSF-05','NSF-06']},
  sc17:{code:'SC-17',t:'Chuyến đang chạy',roles:['op','sup'],uc:['UC-14'],br:['BR-14','BR-31']},
  sc19:{code:'SC-19',t:'Lịch sử nhiệm vụ',roles:['op','sup'],uc:['UC-13'],br:['BR-32']},
  sc20:{code:'SC-20',t:'Tổng quan',roles:['sup'],uc:['UC-19'],br:['BR-30']},
  sc21:{code:'SC-21',t:'Báo cáo vận hành',roles:['sup'],uc:['UC-20'],br:[]},
  sc22:{code:'SC-22',t:'Lịch sử điều phối',roles:['sup'],uc:['UC-21'],br:[]},
  sc23:{code:'SC-23',t:'Hiệu suất robot',roles:['sup'],uc:['UC-20','UC-05'],br:['BR-30']},
  sc18:{code:'SC-18',t:'Trạm sạc',roles:['op','sup','admin'],uc:['UC-23'],br:['BR-33']},
  mqtt:{code:'DEMO',t:'Tin nhắn MQTT',roles:['op','sup','admin'],uc:[],br:[]},
};
const VIEWONLY = {op:['sc18'],sup:['sc07','sc12','sc13','sc14','sc15','sc16','sc18'],admin:['sc18']}; // màn hình dùng chung mà vai trò đó chỉ được xem
const NAV = {
  op:[['Vận hành',['sc13','sc10','sc12','sc11','sc17','sc16']],['Kế hoạch',['sc15','sc19','sc18']],['Kỹ thuật (demo)',['mqtt']]],
  sup:[['Giám sát',['sc20','sc13','sc17','sc12','sc16','sc15','sc18']],['Phân tích',['sc23','sc21','sc22','sc19']],['Hệ thống',['sc07','mqtt']]],
  admin:[['Thiết lập',['sc03','sc04','sc05','sc08','sc06']],['Theo dõi',['sc18']],['Hệ thống',['sc02','sc07','mqtt']]],
};
const HOME = {op:'sc13',sup:'sc20',admin:'sc03'};
const fname=c=>{const f=S.floors.find(x=>x.code===c);return f?f.name.split(' — ')[0]:c};

function head(id,sub,actions=''){const sc=SCREENS[id];const codes=S.showCodes?`<div class="codes"><span>${sc.code}</span>${sc.uc.map(u=>`<span>${u}</span>`).join('')}${(sc.nsf||[]).map(u=>`<span>${u}</span>`).join('')}${sc.br.length?`<span>${sc.br.join(' · ')}</span>`:''}</div>`:'';
  return `<div class="page-h"><div><h1>${sc.t}</h1>${sub?`<p>${sub}</p>`:''}${codes}</div><div class="actions">${actions}</div></div>`}
function floorTabs(act='floor'){return `<div class="tabs">${S.floors.map(f=>`<button class="${S.floor===f.code?'on':''}" data-act="${act}" data-f="${f.code}">${esc(f.name)}</button>`).join('')}</div>`}

/* ---- SC-10 Nhập nhiệm vụ ---- */
/* ---- SC-10 Tạo nhiệm vụ: đơn lẻ hoặc import file Excel theo mẫu ---- */
const XCOLS=[['req','Mã yêu cầu','request_code'],['dest','Khoa nhận','department'],['item','Mã hàng','item_code'],['qty','Số lượng','quantity'],['pri','Ưu tiên','priority'],['dl','Hạn giao','deadline'],['note','Ghi chú','note']];
const TPL_VER='RMMS-YC v3';
const SAMPLE_ROWS=[['YC-0101','F2-WARD-A','TH-AMOX',45,'Cao','10:30','Đơn thuốc mới giường 12'],['YC-0101','F2-WARD-A','VT-GAC',100,'Cao','10:30',''],['YC-0102','F2-PEDS','TH-PARA',20,'Thường','','Hạ sốt ca chiều'],
  ['YC-0103','F2-ICU','TH-NORA',30,'Khẩn','','Thuốc vận mạch'],['YC-0104','F2-ICU','TH-NACL',20,'Thường','11:00','Dịch truyền'],['','F2-SURG','VT-TBANG',25,'Cao','','Thay băng sau mổ'],
  ['YC-0106','F2-WARD-Z','TH-PARA',10,'Thường','','Gõ sai mã khoa'],['YC-0107','F2-CARD','MAY-THO',1,'Khẩn','','Máy thở (thiết bị lớn)'],['YC-0108','F2-PEDS','VT-GANG-S',0,'Thường','',''],['YC-0109','F2-RESP','TH-SALB',6,'Thường','08:00','Hạn đã qua']];
const PRI_VN={'THƯỜNG':'NORMAL','THUONG':'NORMAL','CAO':'HIGH','KHẨN':'URGENT','KHAN':'URGENT','NORMAL':'NORMAL','HIGH':'HIGH','URGENT':'URGENT'};
const codeIn=v=>{v=String(v??'').trim();const m=/\(([A-Z0-9-]+)\)\s*$/.exec(v);if(m)return m[1];return v.split(/\s+[·|-]\s+/)[0].trim()};
function validate(r){
  r.parts=null;r.type=null;r.floor=null;
  const it=itemOf(r.item);if(!it)return `“${r.item||'(trống)'}” không có trong danh mục hàng robot chở: không tạo nhiệm vụ, kho cho người vận chuyển (C3)`;
  const m=MTYPE[it.type];r.type=it.type;
  if(!m||m.mode!=='BATCH')return 'Loại việc của món hàng không hợp lệ';
  if(!m.enabled)return `Loại “${m.name}” đang tắt`;
  const l=loc(r.dest);if(!l)return `Không có khoa “${r.dest||'(trống)'}” trên bản đồ (C1)`;
  if(l.kind!=='DEPT')return `“${l.name}” không phải nơi nhận hàng (C1)`;r.floor=l.floor;
  if(myFloor()&&l.floor!==myFloor())return `${l.name} thuộc ${fname(l.floor)}: Operator ${fname(l.floor).toLowerCase()} nhập dòng này`;
  if(!pickupOf(it.type,l.floor))return `Tầng ${l.floor} chưa có điểm lấy hàng cho “${m.name}” (BR-04)`;
  const q=Number(String(r.qty).trim());if(String(r.qty).trim()===''||!Number.isInteger(q)||q<1)return 'Số lượng phải là số nguyên lớn hơn 0 (C1)';
  if(q>QMAX)return `Số lượng tối đa ${QMAX} mỗi dòng, tách thành nhiều dòng`;
  if(!PRI[r.pri])return 'Ưu tiên phải là Thường, Cao hoặc Khẩn';
  if(r.deadline&&toSec(r.deadline)===null)return 'Hạn giao phải có dạng HH:MM';
  if(r.deadline&&toSec(r.deadline)<=S.simT)return `Hạn giao ${r.deadline} đã qua (C1)`;
  r.parts=splitQty(q,it.cap);return null}
const mkRow=(i,c)=>{const pri=PRI_VN[String(c[4]??'').trim().toUpperCase()]||String(c[4]??'').trim();const r={row:i,req:String(c[0]??'').trim(),dest:codeIn(c[1]),item:codeIn(c[2]).toUpperCase(),qty:String(c[3]??'').trim(),pri,deadline:String(c[5]??'').trim(),note:String(c[6]??'').trim()};r.err=validate(r);return r};
function excelTime(v){if(typeof v==='number'&&v>=0&&v<1){const s=Math.round(v*86400);return String(Math.floor(s/3600)).padStart(2,'0')+':'+String(Math.floor(s%3600/60)).padStart(2,'0')}return String(v??'').trim()}
// đọc file .xlsx bằng SheetJS: tìm sheet YeuCau (hoặc sheet đầu), dòng tiêu đề khớp tên cột của mẫu
function readXlsx(f){
  if(!f)return;const name=f.name||'file';
  if(!/\.xlsx$/i.test(name)){S.imp={file:name,fatal:`RMMS chỉ nhận file Excel theo mẫu (.xlsx). “${name}” không phải file mẫu. Hãy dùng file mẫu tải từ RMMS, điền rồi gửi lại.`};renderPage();return}
  if(!window.XLSX){S.imp={file:name,fatal:'Không tải được thư viện đọc Excel trong khung xem trước này. Dùng “File mẫu” hoặc file bệnh viện gửi để thử.'};renderPage();return}
  const rd=new FileReader();rd.onload=()=>{try{
    const wb=XLSX.read(rd.result,{type:'array'});const sn=wb.SheetNames.find(n=>/^yeu ?cau$/i.test(n.normalize('NFD').replace(/[̀-ͯ]/g,'').replace('đ','d')))||wb.SheetNames[0];
    const meta=wb.Sheets['_RMMS'],ver=meta&&meta.A1?String(meta.A1.v):'';
    const aoa=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,blankrows:false,raw:true});
    const hi=aoa.findIndex(row=>row.some(c=>/^(mã hàng|item_code)$/i.test(String(c??'').trim())));
    if(hi<0){S.imp={file:name,fatal:`Không thấy dòng tiêu đề của mẫu trong sheet “${sn}”. Cần các cột: ${XCOLS.map(c=>c[1]).join(', ')}.`};renderPage();return}
    const hdr=aoa[hi].map(c=>String(c??'').trim().toLowerCase());const idx=XCOLS.map(([k,vn,en])=>hdr.findIndex(h=>h===vn.toLowerCase()||h===en));
    const miss=XCOLS.filter((c,k)=>idx[k]<0&&c[0]!=='req'&&c[0]!=='note'&&c[0]!=='dl').map(c=>c[1]);
    if(miss.length){S.imp={file:name,fatal:'File thiếu cột: '+miss.join(', ')+'. Hãy dùng đúng file mẫu.'};renderPage();return}
    const rows=aoa.slice(hi+1).filter(row=>row.some(c=>String(c??'').trim()!=='')).map((row,k)=>mkRow(hi+2+k,idx.map((j,n)=>j<0?'':n===5?excelTime(row[j]):row[j])));
    S.imp={file:name,rows,warn:ver.startsWith('RMMS-YC')?(ver!==TPL_VER?`File dùng mẫu cũ (${ver}), mẫu hiện tại là ${TPL_VER}. Danh mục có thể đã đổi.`:''):'File không có dấu phiên bản mẫu RMMS (sheet _RMMS). Kiểm tra kỹ từng dòng.'};renderPage()}
    catch(e){S.imp={file:name,fatal:'Không đọc được file Excel này. File có thể bị hỏng hoặc có mật khẩu.'};renderPage()}};
  rd.readAsArrayBuffer(f)}
function splitCell(r){if(r.err||!r.parts)return '<span class="muted">—</span>';const it=itemOf(r.item),tot=r.parts.reduce((a,q)=>a+q,0);
  return `<b>${r.parts.length} nhiệm vụ</b> <span class="muted">= ${r.parts.join(' + ')} ${esc(it.unit)}</span><div class="cells" aria-hidden="true">${r.parts.map(q=>`<i style="--f:${Math.round(q/it.cap*100)}%" title="${q}/${it.cap} ${esc(it.unit)} · ${fkg(q*it.kg)}"></i>`).join('')}</div><div class="muted" style="font-size:12px">tối đa ${it.cap} ${esc(it.unit)}/ngăn · tổng ${fkg(tot*it.kg)}</div>`}
function itemsTable(edit){const bt=Object.keys(MTYPE).filter(k=>MTYPE[k].mode==='BATCH'),cols=edit?8:7;
  return `<table><thead><tr><th>Mã</th><th>Mặt hàng</th><th>Quy cách</th><th>Khối lượng</th><th>Tối đa mỗi ngăn</th><th>Một ngăn đầy</th><th>Giới hạn bởi</th>${edit?'<th></th>':''}</tr></thead><tbody>
  ${bt.map(k=>{const m=MTYPE[k],rt=RTYPE[m.robot],its=S.items.filter(i=>i.type===k);
    return `<tr class="grp"><td colspan="${cols}"><b>${esc(m.name)}</b> <span class="muted">· ${esc(rt.name)}: ${rt.slots} ngăn ${esc(rt.slotDim||'')}, tối đa ${rt.slotKg} kg mỗi ngăn${m.enabled?'':' · loại này đang tắt'}</span></td></tr>`+
    its.map(i=>{const full=i.cap*i.kg;return `<tr><td class="mono nw">${i.code}</td><td><b>${esc(i.name)}</b></td><td class="muted" style="font-size:12.5px">${esc(i.pack)}</td><td class="num nw">${fkg(i.kg)} / ${esc(i.unit)}</td><td class="num nw"><b>${i.cap}</b> ${esc(i.unit)}</td><td class="num nw">${fkg(full)} <span class="muted">· ${Math.round(full/rt.slotKg*100)}% tải ngăn</span></td><td class="muted" style="font-size:12.5px">${esc(i.lim)}</td>${edit?`<td><button class="btn sm" data-act="modal" data-k="item" data-id="${i.code}">Sửa</button></td>`:''}</tr>`}).join('')}).join('')}</tbody></table>`}
// tạo nhiệm vụ từ một yêu cầu: tách theo sức chứa ngăn, các phần chung một mã yêu cầu (C2)
function createReq(o,src){const it=itemOf(o.item),l=loc(o.dest),req=o.req||('YC-'+String(seqReq++).padStart(4,'0')),parts=splitQty(+o.qty,it.cap),out=[];
  parts.forEach((q,i)=>{const t={id:'NV-0'+(seqTask++),batchId:null,type:it.type,floor:l.floor,dest:l.code,priority:o.pri,deadline:o.deadline||'',unote:o.note||'',note:`${it.name} × ${q} ${it.unit}`+(o.note?' · '+o.note:''),item:it.code,qty:q,unit:it.unit,kg:+(q*it.kg).toFixed(3),req,part:i+1,parts:parts.length,status:'pending',createdT:S.simT,robotId:null,requeued:false,file:src.file||null,imp:src.imp||null,by:S.user?S.user.name:SYS};S.tasks.push(t);out.push(t)});return out}
function pgImport(){
  const op=can(),n=S.newM,tab=S.newTab||'imp';
  const tabs=`<div class="tabs" role="tablist"><button class="${tab==='one'?'on':''}" data-act="newTab" data-k="one">Tạo đơn lẻ</button><button class="${tab==='imp'?'on':''}" data-act="newTab" data-k="imp">Import file Excel</button></div>`;
  return head('sc10','Tạo đơn lẻ cho việc đột xuất, hoặc import file Excel theo mẫu do bệnh viện gửi. Số lượng vượt sức chứa một ngăn được tự tách thành nhiều nhiệm vụ cùng mã yêu cầu.',`<button class="btn" data-act="tplInfo">Xem file mẫu</button>`)+tabs+(tab==='one'?newOne(n):newImp());
}
function newOne(n){
  const bt=batchTypes();if(!bt.includes(n.type))n.type=bt[0];const its=S.items.filter(i=>i.type===n.type);if(!its.find(i=>i.code===n.item))n.item=its[0]?its[0].code:'';const it=itemOf(n.item);
  const dests=S.locs.filter(l=>l.kind==='DEPT'&&pickupOf(n.type,l.floor));if(!dests.find(l=>l.code===n.dest))n.dest=dests[0]?dests[0].code:'';const dl=loc(n.dest);
  const q=+n.qty,parts=it&&Number.isInteger(q)&&q>0&&q<=QMAX?splitQty(q,it.cap):[];const pk=dl?pickupOf(n.type,dl.floor):null;
  return `<div class="grid g2"><div class="card"><h2>Thông tin nhiệm vụ</h2><div class="form">
    <label class="f">Loại nhiệm vụ<select id="nm-type" data-chg="newM">${bt.map(k=>`<option value="${k}" ${n.type===k?'selected':''}>${esc(MTYPE[k].name)}</option>`).join('')}</select></label>
    <label class="f">Lấy tại<input value="${esc(pk?pk.name:'—')}" disabled></label>
    <label class="f">Món hàng<select id="nm-item" data-chg="newM">${its.map(i=>`<option value="${i.code}" ${n.item===i.code?'selected':''}>${esc(i.name)} (${i.unit})</option>`).join('')}</select></label>
    <label class="f">Số lượng${it?` (${esc(it.unit)})`:''}<input id="nm-qty" type="number" min="1" max="${QMAX}" value="${esc(n.qty)}" data-chg="newM"></label>
    <label class="f">Giao tới<select id="nm-dest" data-chg="newM">${S.floors.map(f=>{const ds=dests.filter(l=>l.floor===f.code);return ds.length?`<optgroup label="${esc(f.name)}">${ds.map(l=>`<option value="${l.code}" ${n.dest===l.code?'selected':''}>${esc(l.name)}</option>`).join('')}</optgroup>`:''}).join('')}</select></label>
    <label class="f">Mức ưu tiên<select id="nm-pri" data-chg="newM">${Object.keys(PRI).map(k=>`<option value="${k}" ${n.pri===k?'selected':''}>${PRI[k]}</option>`).join('')}</select></label>
    <label class="f">Hạn giao (tuỳ chọn)<input id="nm-dl" type="time" value="${esc(n.dl)}" data-chg="newM"></label>
    <label class="f" style="grid-column:1/-1">Ghi chú<input id="nm-note" value="${esc(n.note)}" placeholder="Ví dụ: giao tận tay điều dưỡng trưởng" data-chg="newM"></label></div></div>
   <div class="card"><div class="trip-h"><h2 style="margin:0">Hệ thống sẽ tạo</h2>${it?`<span class="muted" style="font-size:12.5px">tối đa ${it.cap} ${esc(it.unit)} mỗi ngăn</span>`:''}</div>
    ${parts.length?`<div class="tbl-wrap"><table><thead><tr><th>Nhiệm vụ</th><th>Món hàng</th><th>Số lượng</th><th>Ngăn</th></tr></thead><tbody>${parts.map((x,i)=>`<tr><td class="mono">Phần ${i+1}/${parts.length}</td><td>${esc(it.name)}</td><td class="num">${x} ${esc(it.unit)} · ${fkg(x*it.kg)}</td><td><div class="cells"><i style="--f:${Math.round(x/it.cap*100)}%"></i></div></td></tr>`).join('')}</tbody></table></div>
     <p class="muted" style="font-size:12.5px;margin:8px 0 0">${parts.length>1?`${q} ${esc(it.unit)} vượt sức chứa một ngăn nên được tách thành ${parts.length} nhiệm vụ cùng một mã yêu cầu (C2).`:'Vừa một ngăn.'} Nhiệm vụ vào Hàng chờ, chưa chạy cho tới khi Operator điều phối và phát lệnh.</p>`:`<div class="empty">Nhập số lượng từ 1 đến ${QMAX}.</div>`}
    <div class="actions" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-act="nmReset">Làm lại</button><button class="btn pri" data-act="nmSave" ${parts.length?'':'disabled'}>Tạo ${parts.length||''} nhiệm vụ</button></div></div></div>`}
function newImp(){
  const im=S.imp,rows=im&&im.rows,ok=rows?rows.filter(r=>!r.err):[],bad=rows?rows.length-ok.length:0,gen=ok.reduce((a,r)=>a+r.parts.length,0);
  const byR={};ok.forEach(r=>{const rt=MTYPE[r.type].robot;byR[rt]=(byR[rt]||0)+r.parts.length});
  const inbox=S.files.filter(f=>f.arrived);
  return `<div class="steps"><span class="${!rows?'on':'done'}">1. Chọn file</span><span class="${rows?'on':''}">2. Kiểm tra từng dòng</span><span>3. Tạo nhiệm vụ</span></div>
  <div class="grid g2"><div class="drop" id="dropzone"><div><b>Kéo file Excel (.xlsx) vào đây hoặc chọn từ máy</b><div class="muted" style="font-size:12.5px">Chỉ nhận file theo mẫu RMMS. Mỗi dòng một món hàng; dòng vượt sức chứa một ngăn được tự tách.</div></div>
    <div class="actions"><label class="btn" for="xlsIn">Chọn file…</label><input id="xlsIn" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden><button class="btn" data-act="impSample">Dùng file mẫu (10 dòng)</button></div></div>
   <div class="card outside"><h2>File bệnh viện gửi hôm nay <span class="muted" style="font-weight:400">(email, ngoài hệ thống)</span></h2><div class="list">${inbox.map(f=>`<div class="it" style="cursor:default"><div style="min-width:0"><span class="mono">${esc(f.name)}</span><div class="muted" style="font-size:12px">${hhmm(f.at)} · ${esc(f.from)} · ${f.rows.length} dòng</div></div>${f.opened?'<span class="chip ok">đã import</span>':im&&im.fileRef===f.id?'<span class="chip acc">đang kiểm tra</span>':`<button class="btn sm pri" data-act="openFile" data-id="${f.id}">Mở</button>`}</div>`).join('')||'<p class="muted" style="margin:0">Chưa có file nào.</p>'}</div>
    ${S.files.some(f=>!f.arrived)?`<p class="muted" style="font-size:12px;margin:6px 0 0">Còn ${S.files.filter(f=>!f.arrived).length} file sẽ tới trong buổi sáng.</p>`:''}</div></div>
  ${im&&im.fatal?`<div class="note warn" style="border-color:var(--crit);background:var(--crit-soft)"><b>${esc(im.file)}:</b> ${esc(im.fatal)}</div>`:''}
  ${rows?`<div class="card"><div class="trip-h" style="margin-bottom:8px"><h2 style="margin:0">${esc(im.file)}</h2><span class="actions"><span class="chip ok">${ok.length} dòng hợp lệ</span>${bad?`<span class="chip crit">${bad} dòng lỗi</span>`:''}<span class="chip acc">Sinh ${gen} nhiệm vụ</span></span></div>
    ${im.warn?`<div class="note warn" style="margin:0 0 10px">${esc(im.warn)}</div>`:''}
    ${ok.length?`<div class="note" style="margin:0 0 10px"><b>${ok.length} dòng → ${gen} nhiệm vụ</b>, mỗi nhiệm vụ một ngăn: ${Object.entries(byR).map(([k,x])=>`${esc(RTYPE[k].name)} ${x} ngăn`).join(', ')}. Dòng lỗi bị bỏ qua và ghi vào lịch sử import (C1).</div>`:''}
    <div class="tbl-wrap"><table><thead><tr><th>Dòng</th><th>Mã yêu cầu</th><th>Giao tới</th><th>Món hàng</th><th>SL</th><th>Ưu tiên</th><th>Hạn</th><th>Chia ngăn</th><th>Kết quả</th></tr></thead><tbody>
    ${rows.map(r=>{const it=itemOf(r.item),l=loc(r.dest);return `<tr class="${r.err?'bad':''}"><td class="num">${r.row}</td><td class="mono nw">${esc(r.req||'(tự tạo)')}</td><td>${l?esc(l.name):''} <span class="mono muted nw">${esc(r.dest)}</span>${l?`<div class="muted" style="font-size:12px">${l.floor}</div>`:''}</td><td>${it?`<b>${esc(it.name)}</b>`:''} <span class="mono muted nw">${esc(r.item)}</span></td><td class="num nw">${esc(r.qty)}${it?' '+esc(it.unit):''}</td><td>${PRI[r.pri]?priChip(r.pri):esc(r.pri)}</td><td class="num">${esc(r.deadline||'—')}</td><td style="min-width:150px">${splitCell(r)}</td><td>${r.err?`<span style="color:var(--crit)">✕ ${esc(r.err)}</span>`:'<span style="color:var(--ok)">✓ Hợp lệ</span>'}${r.note?`<div class="muted" style="font-size:12px">${esc(r.note)}</div>`:''}</td></tr>`}).join('')}
    </tbody></table></div>
    <div class="actions" style="justify-content:space-between;margin-top:12px"><span class="muted" style="font-size:12.5px">Các dòng cùng mã yêu cầu thuộc một yêu cầu. Bỏ trống mã thì hệ thống tự tạo.</span><span class="actions"><button class="btn" data-act="impClear">Chọn file khác</button><button class="btn pri" data-act="impSave" ${ok.length?'':'disabled'}>Tạo ${gen} nhiệm vụ</button></span></div></div>`:''}
  <div class="card tbl-wrap"><h2>Lịch sử import hôm nay</h2><table><thead><tr><th>Lô nhập</th><th>File</th><th>Người nhập</th><th>Giờ</th><th>Dòng</th><th>Hợp lệ</th><th>Lỗi</th><th>Nhiệm vụ sinh ra</th></tr></thead><tbody>${[...S.imports].reverse().map(b=>`<tr><td class="mono">${b.id}</td><td class="mono" style="font-size:12.5px">${esc(b.file)}</td><td>${esc(b.by)}</td><td class="num">${hhmm(b.t)}</td><td class="num">${b.total}</td><td class="num">${b.ok}</td><td class="num">${b.bad}</td><td class="num">${b.gen}</td></tr>`).join('')||'<tr><td colspan="8" class="muted">Chưa có.</td></tr>'}</tbody></table></div>
  <details class="card tbl-wrap"><summary><b>Danh mục mặt hàng và sức chứa mỗi ngăn</b> <span class="muted">(${S.items.length} mặt hàng, Administrator sửa ở màn Danh mục hàng)</span></summary><div style="margin-top:10px">${itemsTable(false)}</div></details>`}
function tplModal(){const its=S.items.filter(i=>batchTypes().includes(i.type)),ds=S.locs.filter(l=>l.kind==='DEPT');
  return `<h2>File mẫu yêu cầu giao hàng (.xlsx)</h2>
  <p class="muted" style="margin:-6px 0 0">RMMS sinh file mẫu từ danh mục hiện tại; bệnh viện điền rồi gửi lại Operator. Mỗi lần Admin đổi danh mục, file mẫu tự cập nhật.</p>
  <div class="tbl-wrap"><table><thead><tr><th>Sheet</th><th>Nội dung</th></tr></thead><tbody>
   <tr><td class="mono">YeuCau</td><td>Một dòng một món hàng: ${XCOLS.map(c=>`<b>${c[1]}</b>`).join(', ')}. Ô Khoa nhận, Mã hàng, Ưu tiên là danh sách thả xuống; Số lượng chỉ nhận số nguyên 1 đến ${QMAX}; Hạn giao định dạng giờ.</td></tr>
   <tr><td class="mono">DanhMuc</td><td>Khoá, chỉ đọc: ${ds.length} khoa nhận và ${its.length} mặt hàng kèm sức chứa mỗi ngăn, để người điền biết sẽ bị tách thành mấy nhiệm vụ.</td></tr>
   <tr><td class="mono">_RMMS</td><td>Ẩn: phiên bản mẫu (<span class="mono">${TPL_VER}</span>) và ngày danh mục. File mẫu cũ hoặc không có dấu này bị cảnh báo khi import.</td></tr></tbody></table></div>
  <div class="tbl-wrap"><table><thead><tr>${XCOLS.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody><tr><td class="mono">YC-0101</td><td>Khoa Nội A (F2-WARD-A) ▾</td><td>TH-AMOX · Amoxicillin 500 mg ▾</td><td class="num">45</td><td>Cao ▾</td><td class="num">10:30</td><td>Giường 12</td></tr><tr><td class="mono">YC-0101</td><td>Khoa Nội A (F2-WARD-A) ▾</td><td>VT-GAC · Gạc vô khuẩn ▾</td><td class="num">100</td><td>Cao ▾</td><td class="num">10:30</td><td></td></tr></tbody></table></div>
  <p class="muted" style="font-size:12.5px;margin:0">Vì sao không dùng CSV: CSV không có danh sách thả xuống hay kiểm tra kiểu dữ liệu, dễ lỗi dấu tiếng Việt khi mở bằng Excel, và không biết người gửi dùng mẫu phiên bản nào. File Excel mẫu chặn lỗi ngay lúc khoa điền, RMMS chỉ còn kiểm tra những lỗi mẫu không chặn được (hạn đã qua, khoa vừa ngừng dùng).</p>
  <div class="actions" style="justify-content:flex-end"><button class="btn" data-act="tplDl">Tải file mẫu</button><button class="btn pri" data-act="close">Đóng</button></div>`}
/* ---- SC-11 Kế hoạch điều phối ---- */
/* ---- v8: trạng thái nhiệm vụ theo FinalV2 / tài liệu 05/11 ---- */
function mst(t){if(t.status==='cancelled')return ['Đã huỷ','','CANCELLED'];if(t.status==='completed')return t.byHuman?['Người giao tay','ok','COMPLETED_BY_HUMAN']:['Hoàn thành','ok','COMPLETED'];
  if(t.status==='failed')return t.deliveryFail?['Giao không thành công','warn','DELIVERY_FAILED']:['Thất bại','crit','FAILED'];if(t.status==='in_progress')return ['Đang giao','acc','IN_PROGRESS'];
  if(t.status==='assigned')return ['Đã giao robot','acc','ASSIGNED'];return t.requeued?['Chờ giao lại','warn','RESCHEDULED']:['Chờ điều phối','','PENDING']}
const isWait=t=>t.status==='pending'||t.status==='waiting_robot';
const isRun=t=>t.status==='assigned'||t.status==='in_progress';
const isFailOpen=t=>t.status==='failed'&&t.deliveryFail;
/* ---- SC-12 Hàng chờ ---- */
function pgQueue(){
  const sup=!can(),T=todayStats(),f=S.qFilter||'all';
  const pool=S.tasks.filter(t=>isWait(t)||isRun(t)||isFailOpen(t));
  const F=[['all','Tất cả',pool],['wait','Chờ điều phối',pool.filter(isWait)],['run','Đang thực hiện',pool.filter(isRun)],['fail','Giao không thành công',pool.filter(isFailOpen)],...batchTypes().map(k=>[k,MTYPE[k].name,pool.filter(t=>t.type===k)])];
  const cur=(F.find(x=>x[0]===f)||F[0]);const rows=[...cur[2]].sort((a,b)=>{const o=t=>isWait(t)?0:isFailOpen(t)?1:2;return (o(a)-o(b))||(isWait(a)?score(b)-score(a):(a.relT||0)-(b.relT||0))});
  const oldest=T.queue.length?Math.max(...T.queue.map(t=>S.simT-t.createdT)):0;
  const act=t=>{if(sup)return '';
    if(isWait(t))return `<button class="btn sm" data-act="mEdit" data-id="${t.id}">Sửa</button> <button class="btn sm danger" data-act="mCancel" data-id="${t.id}">Huỷ</button>`;
    if(isFailOpen(t))return t.onboard?'<span class="muted" style="font-size:12px">Robot đang mang hàng về điểm lấy</span>':`${(t.failCount||0)>=2?'<div class="chip warn plain wrap" style="margin-bottom:4px">Đã thất bại 2 lần, không tự giao lại</div>':''}<button class="btn sm pri" data-act="mRedo" data-id="${t.id}">Giao lại</button> <button class="btn sm danger" data-act="mCancel" data-id="${t.id}">Huỷ</button>`;
    return '<span class="muted" style="font-size:12px">Đã phát lệnh</span>'};
  return head('sc12',sup?'Nhiệm vụ đang chờ, đang chạy và đơn giao không thành công. Bạn đang xem ở chế độ chỉ xem.':'Sắp theo điểm ưu tiên: mức ưu tiên, hạn giao và thời gian chờ. Chỉ sửa hoặc huỷ được khi chưa phát lệnh (C4). Đơn giao không thành công: khi hàng đã về điểm lấy, chọn giao lại hoặc huỷ (A1).',
    sup?'':`<button class="btn pri" data-act="nav" data-r="sc11">Điều phối ${S.tasks.filter(isWait).length} nhiệm vụ</button>`)+
  (sup?`<div class="kpis">${kpi('Đang chờ điều phối',T.queue.length,T.queue.length?`lâu nhất ${durS(oldest)}`:'không có đơn chờ')}${kpi('Đang chạy',T.run.length,'đã giao cho robot')}${kpi('Quá hạn',T.overdue.length,T.overdue.length?'chưa xong mà đã quá hạn':'không có đơn trễ',{color:T.overdue.length?'var(--crit)':null})}${kpi('Giao không thành công',pool.filter(isFailOpen).length,'chờ Operator giao lại hoặc huỷ')}</div>`:'')+
  `<div class="tabs">${F.map(([k,v,ar])=>`<button class="${f===k?'on':''}" data-act="qf" data-k="${k}">${v} <span class="muted">${ar.length}</span></button>`).join('')}</div>
  <div class="card tbl-wrap"><table><thead><tr><th>Nhiệm vụ</th><th>Yêu cầu</th><th>Món hàng</th><th>Giao tới</th><th>Ưu tiên</th><th>Điểm</th><th>Hạn</th><th>Đã chờ</th><th>Trạng thái</th>${sup?'':'<th></th>'}</tr></thead><tbody>
  ${rows.map(t=>{const sp=scoreParts(t),w=isWait(t);return `<tr><td class="mono nw"><a href="#" data-act="mInfo" data-id="${t.id}">${t.id}</a></td><td class="mono muted nw">${t.req||'—'}${t.parts>1?`<div style="font-size:11px">phần ${t.part}/${t.parts}</div>`:''}</td><td>${esc(tItem(t)||t.note||MTYPE[t.type].name)}</td><td>${esc(locName(t.dest))}<div class="muted" style="font-size:12px">${t.floor}</div></td><td>${priChip(t.priority)}</td>
    <td class="num" title="Mức ưu tiên ${sp.lv} + hạn ${sp.dl} + chờ ${sp.w}${t.requeued?' + giao lại 15':''}"><b>${w?sp.total:'—'}</b></td><td class="num">${t.deadline||'—'}${isLate(t)?' <span class="chip crit plain">trễ</span>':''}</td><td class="num muted nw">${durS(S.simT-t.createdT)}</td>
    <td>${tsChip(t)}${t.robotId&&!w?` <span class="muted" style="font-size:12px">${rlink(t.robotId)}${t.slot?' · ngăn '+t.slot:''}</span>`:''}${t.failReason&&isFailOpen(t)?`<div class="muted" style="font-size:12px">${esc(t.failReason)}</div>`:''}</td>${sup?'':`<td class="nw" style="text-align:right">${act(t)}</td>`}</tr>`}).join('')||`<tr><td colspan="10"><div class="empty">Không có nhiệm vụ nào.</div></td></tr>`}
  </tbody></table></div>
  <p class="muted" style="font-size:12.5px">Nhiệm vụ đã xong hoặc đã huỷ nằm ở <a href="#" data-act="nav" data-r="sc19">Lịch sử nhiệm vụ</a>. Không có robot rảnh thì nhiệm vụ nằm chờ ở đây và điểm ưu tiên tăng dần theo thời gian chờ (C5).</p>`}
function mEditModal(d){const t=task(d.id);if(!t)return '<p>Nhiệm vụ không còn.</p>';const it=itemOf(t.item);
  return `<h2>Sửa ${t.id}</h2><p class="muted" style="margin:-6px 0 0">${esc(tItem(t))} → ${esc(locName(t.dest))} · chỉ sửa được khi chưa phát lệnh (C4)</p><div class="form">
  ${it?`<label class="f">Số lượng (tối đa ${it.cap} ${esc(it.unit)}/ngăn)<input id="me-qty" type="number" min="1" max="${it.cap}" value="${t.qty}"></label>`:''}
  <label class="f">Ưu tiên<select id="me-pri">${Object.keys(PRI).map(k=>`<option value="${k}" ${t.priority===k?'selected':''}>${PRI[k]}</option>`).join('')}</select></label>
  <label class="f">Hạn giao<input id="me-dl" type="time" value="${esc(t.deadline||'')}"></label><label class="f" style="grid-column:1/-1">Ghi chú<input id="me-note" value="${esc(t.unote||'')}"></label></div>
  ${mFoot('mSave','Lưu',` data-id="${t.id}"`)}`}
function mCancelModal(d){const t=task(d.id);if(!t)return '<p>Nhiệm vụ không còn.</p>';const f=isFailOpen(t);
  return `<h2>Huỷ ${t.id}?</h2><p class="muted" style="margin:-6px 0 0">${esc(tItem(t)||t.note)} → ${esc(locName(t.dest))}. ${f?'Hàng đã về điểm lấy; huỷ khi khoa báo không cần nữa (A1).':'Chỉ huỷ được khi chưa phát lệnh cho robot (C4).'}</p>
  <label class="f">Lý do<input id="mc-why" value="${f?'Khoa báo không cần nữa':'Operator tạo nhầm'}"></label>
  <div class="actions" style="justify-content:flex-end"><button class="btn" data-act="close">Không huỷ</button><button class="btn danger" data-act="mCancelOk" data-id="${t.id}">Huỷ nhiệm vụ</button></div>`}
/* ---- SC-11 Điều phối ---- */
function planHistory(open){const bs=[...S.batches].reverse();
  return `<details class="card hist" ${open?'open':''}><summary><b>Các lần phát lệnh hôm nay (${bs.length})</b> <span class="muted">· chỉ để xem lại, không liên quan tới kế hoạch đang soạn</span></summary>
  <div class="tbl-wrap" style="margin-top:10px"><table><thead><tr><th>Lô</th><th>Giờ</th><th>Cách xếp</th><th>Chuyến</th><th>Nhiệm vụ</th><th>Quãng đường</th><th>Theo thứ tự nhập</th><th>Kết quả</th></tr></thead><tbody>${bs.map(b=>`<tr><td class="mono">${b.id}</td><td class="num">${hhmm(b.time)}</td><td>${b.source==='AI'?'<span class="chip acc plain">AI Scheduler</span>':'<span class="chip warn plain">Dự phòng</span>'}${b.adjust?` <span class="muted" style="font-size:12px">chỉnh ${b.adjust} lần</span>`:''}</td><td class="num">${b.trips}</td><td class="num">${b.tasks}</td><td class="num">${b.aiDist} m</td><td class="num">${b.simpleDist} m</td><td>${esc(b.result||'')}</td></tr>`).join('')||'<tr><td colspan="8" class="muted">Chưa phát lệnh lần nào.</td></tr>'}</tbody></table></div></details>`}
function pgPlan(){
  const p=S.plan,pend=S.tasks.filter(isPend),op=can();
  const sub='AI Scheduler ghép các đơn cùng điểm lấy vào một chuyến theo số ngăn của robot, ưu tiên <b>kịp hạn</b> rồi mới tới <b>ít đường</b>. Operator xem, chỉnh nếu cần, rồi phát lệnh một lần cho cả kế hoạch.';
  if(!p){const bt=batchTypes();
    return head('sc11',sub,op?`<button class="btn pri" data-act="mkplan" ${pend.length?'':'disabled'}>Lập kế hoạch (${pend.length} nhiệm vụ)</button>`:'')+
    (pend.length?'':`<div class="empty">Không có nhiệm vụ chờ điều phối. <a href="#" data-act="nav" data-r="sc10">Tạo nhiệm vụ</a> để bắt đầu.</div>`)+
    `<div class="grid g3">${bt.map(k=>{const m=MTYPE[k],ts=pend.filter(t=>t.type===k),rs=S.robots.filter(r=>r.type===m.robot&&r.connected&&r.state==='idle'&&!r.suspended&&r.battery>=S.config.lowBat);
      return `<div class="card"><div class="trip-h"><h2 style="margin:0">${esc(m.name)}</h2>${rtChip(m.robot)}</div><div class="kpis" style="margin-top:10px">${kpi('Nhiệm vụ chờ',ts.length,ts.length?S.floors.map(f=>`${f.code}: ${ts.filter(t=>t.floor===f.code).length}`).join(' · '):'')}${kpi('Robot rảnh',rs.length,`${RTYPE[m.robot].slots} ngăn mỗi robot`)}</div></div>`}).join('')}</div>`+planHistory(true)}
  const lateIds=Object.keys(p.reasons),lateN=lateIds.length,N=p.trips.reduce((a,t)=>a+t.taskIds.length,0);
  const baseLate=pend.filter(t=>{const b=p.base.pred[t.id],d=dlSec(t);return b&&d!=null&&b.done>=d+GRACE}).length;
  const auto=!!p.why&&p.why.startsWith('Tự');
  const busy=S.robots.filter(r=>r.state!=='idle'&&pend.some(t=>t.floor===r.floor&&MTYPE[t.type].robot===r.type));
  const bar=pos=>`<div class="planbar ${pos}"><div style="min-width:0"><b>Kế hoạch đề xuất</b> <span class="muted">· ${auto?'hệ thống tự soạn':'lập'} lúc ${hhmm(p.created)}</span><div class="muted" style="font-size:12.5px">${p.trips.length} chuyến · ${N} nhiệm vụ${p.waiting.length?` · ${p.waiting.length} chờ chuyến sau`:''}${lateN?` · <b style="color:var(--crit)">${lateN} đơn sẽ trễ</b>`:''}${p.adjust?` · đã chỉnh tay ${p.adjust} lần`:''}</div></div>
    ${op?`<div class="actions"><button class="btn" data-act="planClear">Bỏ kế hoạch</button><button class="btn" data-act="mkplan">Lập lại</button><button class="btn pri" data-act="askRelease" ${p.trips.length?'':'disabled'}>Phát lệnh ${p.trips.length} chuyến</button></div>`:''}</div>`;
  const waitRow=id=>{const x=task(id),pr=p.pred[id];return `<div class="actions" style="padding:4px 0">${priChip(x.priority)} <b>${esc(locName(x.dest))}</b> <span class="mono muted">${id}</span> <span class="muted">${esc(tItem(x))} · dự kiến ${hhmm(pr.done)}</span> ${dueChip(pr.done,dlSec(x))}
    ${op?`<select class="btn sm" aria-label="Giao ${id}" data-chg="moveTask" data-id="${id}" data-from="-1"><option value="">Giao cho…</option>${p.robotsAtPlan.filter(rid=>{const rb=robot(rid);return rb&&rb.type===MTYPE[x.type].robot&&rb.floor===x.floor}).map(rid=>`<option value="${rid}">→ ${rid}</option>`).join('')}</select>`:''}</div>`};
  const busyCard=busy.length?`<div class="card"><h2>Robot đang bận (không có trong kế hoạch này)</h2>${busy.map(r=>{const a=availAt(r);return `<div class="actions" style="padding:3px 0">${rtChip(r.type).replace(r.type,r.id)} ${rsChip(r)} <span class="muted">${a==null?'chưa dùng được':'dự kiến rảnh lúc '+hhmm(a)}</span></div>`}).join('')}</div>`:'';
  const notes=(p.source==='FALLBACK'?`<div class="note warn"><b>AI dispatcher không phản hồi</b>, kế hoạch dùng thuật toán dự phòng: mỗi chuyến chở 1 đơn, lấy đơn theo điểm ưu tiên từ cao xuống, robot rảnh gần điểm lấy nhất nhận trước (BR-15). Đơn chưa có robot chờ lượt sau.</div>`:'')+
    (auto?`<div class="note"><b>Kế hoạch này do hệ thống tự soạn</b> vì ${esc(p.why.replace('Tự soạn vì ',''))} trong khi còn đơn chờ. Robot chưa chạy cho tới khi Operator bấm Phát lệnh.</div>`:'');
  const cmp=`<div class="card"><h2>So sánh: ${p.source==='AI'?'AI':'thuật toán dự phòng'} với xếp theo thứ tự nhập</h2><div class="cmp">
    <div class="${lateN<baseLate?'win':''}"><span class="muted">Số đơn sẽ trễ</span><b>${lateN} <span class="muted" style="font-size:13px">/ ${baseLate}</span></b></div>
    <div class="${p.late<p.base.late-1e-6?'win':''}"><span class="muted">Phút trễ × trọng số ưu tiên</span><b>${p.late.toFixed(1)} <span class="muted" style="font-size:13px">/ ${p.base.late.toFixed(1)}</span></b></div>
    <div class="${p.dist<p.base.dist-1?'win':''}"><span class="muted">Tổng quãng đường</span><b>${Math.round(p.dist)} m <span class="muted" style="font-size:13px">/ ${Math.round(p.base.dist)} m</span></b></div>
    <div><span class="muted">Chuyến cuối về trạm</span><b>${hhmm(p.finish)}</b></div></div>
    <p class="muted" style="font-size:12.5px;margin:8px 0 0">Số bên trái là kế hoạch này, bên phải là xếp theo thứ tự nhập. Dừng ${S.config.stopProd} s mỗi điểm.</p></div>`;
  const late=lateN?`<div class="card" style="border-color:var(--crit)"><h2 style="color:var(--crit)">${lateN} đơn không thể kịp hạn với số robot hiện có</h2>
    <p class="muted" style="margin:0 0 8px">AI để đơn <b>Thường</b> chịu trễ trước, giữ đúng hạn cho đơn Khẩn và Cao. Operator có thể chấp nhận (rồi gọi báo khoa) hoặc nâng ưu tiên một đơn để AI tính lại.</p>
    <div class="tbl-wrap"><table><thead><tr><th>Đơn</th><th>Khoa</th><th>Ưu tiên</th><th>Hạn</th><th>Dự kiến</th><th>Trễ</th><th>Lý do</th></tr></thead><tbody>
    ${lateIds.map(id=>{const x=task(id),r=p.reasons[id];return `<tr><td class="mono">${id}</td><td>${esc(locName(x.dest))}</td><td>${op?`<select class="btn sm" aria-label="Ưu tiên ${id}" data-chg="setPri" data-id="${id}">${Object.keys(PRI).map(k=>`<option value="${k}" ${x.priority===k?'selected':''}>${PRI[k]}</option>`).join('')}</select>`:priChip(x.priority)}</td><td class="num">${x.deadline}</td><td class="num">${hhmm(p.pred[id].done)}</td><td><span class="chip crit plain">${r.late}'</span></td><td>${esc(r.why)}</td></tr>`}).join('')}
    </tbody></table></div></div>`:(N?`<div class="note" style="border-color:var(--ok);background:var(--ok-soft)">Mọi đơn có hạn đều kịp với kế hoạch này.</div>`:'');
  const trips=p.trips.length?`<div class="grid gtrip">${p.trips.map((t,ti)=>{const r=robot(t.robotId),cap=slotsOf(r),pkl=loc(t.pickup);
    return `<div class="trip"><div class="trip-h"><div><b>Chuyến ${ti+1}</b> ${rtChip(r.type).replace(r.type,r.id)} <span class="muted">· ${t.floor} · pin ${Math.round(r.battery)}%</span></div><div class="slots" title="${t.taskIds.length}/${cap} ngăn">${Array.from({length:cap},(_,k)=>`<i class="${k<t.taskIds.length?'f':''}"></i>`).join('')}</div></div>
      <div class="muted" style="font-size:12.5px">${t.taskIds.length}/${cap} ngăn · ${fkg(t.taskIds.reduce((a,id)=>a+tKg(task(id)),0))} / ${RTYPE[r.type].payload} kg · ${Math.round(t.dist)} m · về trạm lúc ${hhmm(t.back)}</div>
      <div class="seq"><div class="s"><span class="n">L</span><span>Lấy hàng tại <b>${esc(pkl?pkl.name:t.pickup)}</b></span><span></span></div>
      ${t.taskIds.map((tid,k)=>{const x=task(tid);return `<div class="s pl"><span class="n">${k+1}</span><span><b>${esc(locName(x.dest))}</b> ${priChip(x.priority)} <span class="mono muted">${x.id}</span><br><span class="muted" style="font-size:12px">Ngăn ${k+1} · ${esc(x.note||'')} · ${fkg(tKg(x))}${x.deadline?` · hạn ${x.deadline}`:''} · dự kiến ${hhmm(p.pred[tid].done)}</span></span>
        <span class="actions" style="grid-column:2">${dueChip(p.pred[tid].done,dlSec(x))}${op?`
        <select class="btn sm" aria-label="Ưu tiên ${x.id}" data-chg="setPri" data-id="${x.id}">${Object.keys(PRI).map(q=>`<option value="${q}" ${x.priority===q?'selected':''}>${PRI[q]}</option>`).join('')}</select>
        <select class="btn sm" aria-label="Chuyển ${x.id}" data-chg="moveTask" data-id="${x.id}" data-from="${t.robotId}"><option value="">Chuyển…</option>${p.robotsAtPlan.filter(rid=>{const rb=robot(rid);return rid!==t.robotId&&rb&&rb.type===r.type&&rb.floor===r.floor}).map(rid=>`<option value="${rid}">→ ${rid}</option>`).join('')}<option value="__wait">→ Để chờ</option></select>`:''}</span></div>`}).join('')}
      <div class="s"><span class="n">↩</span><span class="muted">Về trạm sạc ${esc(locName(r.home))}</span><span></span></div></div>
      ${op?`<div class="actions" style="justify-content:flex-end"><button class="btn sm" data-act="dropTrip" data-id="${t.robotId}">Bỏ chuyến này</button></div>`:''}</div>`}).join('')}</div>`
    :`<div class="note warn"><b>Chưa có robot rảnh</b> để nhận ${p.waiting.length} nhiệm vụ. Không cần làm gì: khi một robot về trạm, hệ thống tự soạn kế hoạch và báo Operator (C5).</div>`;
  const wait=p.waiting.length?`<div class="card"><h2>Chờ chuyến sau (${p.waiting.length})</h2><p class="muted" style="margin:0 0 8px">Không còn ngăn trống trên robot đúng loại, cùng tầng, đủ pin (BR-12, BR-13). Sẽ được xếp ở lần điều phối sau.</p>${p.waiting.map(waitRow).join('')}</div>`:'';
  return head('sc11',sub)+`<section class="planbox" aria-label="Kế hoạch đề xuất">${bar('top')}${notes}${p.trips.length?cmp+late:''}${trips}${wait}${busyCard}</section>
   <p class="muted" style="font-size:12.5px;margin:0">Sau khi phát lệnh, chuyến bị khoá; muốn đổi chỉ có thể qua xử lý sự cố (BR-14).</p>`+planHistory(false)}
/* ---- SC-17 Chuyến đang chạy ---- */
const TKIND={DELIVERY:'Giao hàng',REASSIGN:'Giao lại (thay robot)',WASTE:'Gom rác',CLEAN:'Lau hành lang'};
function tripCard(tr){const r=robot(tr.robotId);if(!r)return '';const pk=tr.stops.find(s=>s.kind==='pickup'),ids=pk?pk.taskIds:[],active=tr.status==='active',a=r.await&&r.state==='stopped'?r.await:null;
  const slotRow=ids.length&&r.slots?`<div class="actions" style="font-size:12.5px"><span class="muted">Ngăn hàng</span><div class="slots">${Array.from({length:r.slots},(_,k)=>{const t=ids.map(task).find(x=>x&&x.slot===k+1);const c=a&&t&&a.cells.find(x=>x.taskId===t.id);
      const has=t&&pk.done&&(c?!c.done:(t.status==='in_progress'||t.status==='assigned'||(t.status==='failed'&&t.onboard))&&!t.misTaken);const cls=!has?'':t.status==='failed'?'x':'f';
      return `<i class="${cls}" title="Ngăn ${k+1}: ${t?t.id+' · '+esc(tItem(t))+' · '+(has?'có hàng':'trống'):'không dùng'}"></i>`}).join('')}</div><span class="muted">${pk&&pk.done?'cảm biến: '+fkg(loadKg(r)):'chưa nạp hàng'}</span></div>`:'';
  const seq=tr.stops.map((s,i)=>{const cur=active&&i===tr.idx;const cls=s.done?'done':cur?'cur':'';const label={pickup:'Lấy hàng',drop:'Giao',return:'Mang hàng về',visit:TKIND[tr.kind]||'Đi qua'}[s.kind]||s.kind;
    let now='';if(s.done)now=s.doneT!=null?hhmm(s.doneT):'xong';else if(cur&&r.state==='stopped')now=s.kind==='drop'&&a?`Chờ khoa lấy hàng · còn ${mmss(r.stopLeft)}`:s.kind==='pickup'?(r.short?'Thiếu hàng, đang chờ':'Đang xếp hàng'):s.kind==='return'?'Đang dỡ hàng':'Đang dừng';
      else if(active&&i>=tr.idx&&r.connected&&['moving','stopped'].includes(r.state)){try{now=(cur?'Đang tới · ':'')+'~'+hhmm(etaStop(r,tr,i))}catch(e){now=cur?'Đang tới':''}}else if(cur)now=rsChip(r);
    return `<div class="s ${cls}"><span class="n">${s.done?'✓':i+1}</span><span>${label} · <b>${esc(locName(s.loc))}</b>${s.taskIds.length&&s.kind!=='pickup'?`<br><span class="muted" style="font-size:12px">${s.taskIds.map(id=>{const t=task(id);return t?`${id} · ${esc(tItem(t)||'')} · ${mst(t)[0].toLowerCase()}`:id}).join('<br>')}</span>`:s.kind==='pickup'?`<br><span class="muted" style="font-size:12px">${s.taskIds.length} ngăn</span>`:''}</span><span class="muted" style="font-size:12px;text-align:right">${now}</span></div>`}).join('');
  return `<div class="trip"><div class="trip-h"><div><b class="mono">${tr.id}</b> ${rtChip(r.type).replace(r.type,r.id)} <span class="muted">· ${TKIND[tr.kind]||tr.kind} · ${r.floor}</span>${tr.kind==='REASSIGN'?' <span class="chip acc plain">thay robot hỏng</span>':''}</div><div class="actions">${rsChip(r)}<div style="width:70px">${batBar(r.battery)}</div></div></div>${slotRow}<div class="seq">${seq}</div></div>`}
function pgTrips(){const act=S.trips.filter(t=>t.status==='active'),done=S.trips.filter(t=>t.status!=='active').slice(-10).reverse();
  return head('sc17','Từng điểm dừng của chuyến đang chạy và trạng thái ngăn hàng do cảm biến báo về (có hàng hay trống).')+
  `<div class="grid gtrip" id="live-trips">${act.length?act.map(tripCard).join(''):'<div class="empty">Không có chuyến nào đang chạy.</div>'}</div>
  <div class="card tbl-wrap"><h2>Chuyến đã kết thúc</h2><table><thead><tr><th>Chuyến</th><th>Robot</th><th>Loại</th><th>Bắt đầu</th><th>Kết thúc</th><th>Điểm dừng</th><th>Kết quả</th></tr></thead><tbody>${done.map(t=>`<tr><td class="mono">${t.id}</td><td>${rlink(t.robotId)}</td><td>${TKIND[t.kind]||t.kind}</td><td class="num">${t.start!=null?hhmm(t.start):'—'}</td><td class="num">${t.end!=null?hhmm(t.end):'—'}</td><td class="num">${t.stops.length||'—'}</td><td>${t.status==='done'?'<span class="chip ok">Hoàn thành</span>':'<span class="chip crit">Dừng giữa chừng (sự cố)</span>'}</td></tr>`).join('')||'<tr><td colspan="7" class="muted">Chưa có.</td></tr>'}</tbody></table></div>`}
/* ---- SC-19 Lịch sử nhiệm vụ ---- */
function pgMHist(){const f=S.hf||'all';
  const pool=S.tasks.filter(t=>['completed','cancelled'].includes(t.status)||t.status==='failed'||t.requeued||(t.fails&&t.fails.length));
  const F=[['all','Tất cả',pool],['COMPLETED','Hoàn thành',pool.filter(t=>mst(t)[2]==='COMPLETED')],['COMPLETED_BY_HUMAN','Người giao tay',pool.filter(t=>mst(t)[2]==='COMPLETED_BY_HUMAN')],['DELIVERY_FAILED','Từng giao không thành công',pool.filter(t=>t.deliveryFail||(t.fails&&t.fails.length))],['RESCHEDULED','Chờ giao lại',pool.filter(t=>mst(t)[2]==='RESCHEDULED')],['CANCELLED','Đã huỷ',pool.filter(t=>t.status==='cancelled')],['sched','Theo lịch',pool.filter(t=>MTYPE[t.type]&&MTYPE[t.type].mode!=='BATCH')]];
  const cur=F.find(x=>x[0]===f)||F[0];const rows=[...cur[2]].sort((a,b)=>(b.doneT||b.createdT)-(a.doneT||a.createdT));
  return head('sc19','Nhiệm vụ đã xong, đã huỷ, giao không thành công hoặc phải giao lại trong ngày. Bấm một dòng để xem các lần đổi trạng thái.')+
  `<div class="tabs">${F.map(([k,v,ar])=>`<button class="${f===k?'on':''}" data-act="hf" data-k="${k}">${v} <span class="muted">${ar.length}</span></button>`).join('')}</div>
  <div class="card tbl-wrap"><table><thead><tr><th>Nhiệm vụ</th><th>Loại</th><th>Nội dung</th><th>Giao tới</th><th>Robot</th><th>Tạo lúc</th><th>Xong lúc</th><th>Trạng thái</th></tr></thead><tbody>
  ${rows.map(t=>`<tr class="click" data-act="mInfo" data-id="${t.id}"><td class="mono nw">${t.id}</td><td>${esc(MTYPE[t.type]?MTYPE[t.type].name:t.type)}</td><td>${esc(tItem(t)||t.note||'')}</td><td>${esc(locName(t.dest))}</td><td>${t.robotId?esc(t.robotId):'—'}</td><td class="num">${hhmm(t.createdT)}</td><td class="num">${t.doneT!=null&&t.status!=='pending'?hhmm(t.doneT):'—'}</td><td>${tsChip(t)}${(t.failCount||0)>0&&t.status!=='failed'?` <span class="chip warn plain">${t.failCount} lần không thành công</span>`:''}</td></tr>`).join('')||'<tr><td colspan="8"><div class="empty">Không có nhiệm vụ nào.</div></td></tr>'}</tbody></table></div>`}
function mTimeline(t){const ev=[];const add=(tt,a,b)=>{if(tt!=null)ev.push([tt,a,b||''])};
  add(t.createdT,'Tạo nhiệm vụ (PENDING)',t.file?'từ '+t.file:t.batchId&&t.batchId.startsWith('LD')?'sinh từ lịch '+t.batchId:t.by||'');
  (t.fails||[]).forEach(x=>{add(x.relT,`Phát lệnh cho ${x.robot||'robot'} (ASSIGNED)`);add(x.arrT,'Robot tới khoa, mở ngăn');add(x.t,'Giao không thành công (DELIVERY_FAILED)',x.reason);add(x.retT,'Hàng đã về điểm lấy');add(x.redoT,'Operator chọn giao lại (RESCHEDULED)')});
  if(!(t.fails||[]).some(x=>x.relT===t.relT))add(t.relT,`Phát lệnh cho ${t.robotId||'robot'} (ASSIGNED)`,t.slot?'ngăn '+t.slot:'');const tr=trip(t.tripId),pk=tr&&tr.stops.find(s=>s.kind==='pickup');if(pk&&pk.done&&pk.taskIds.includes(t.id))add(pk.doneT,'Đã xếp vào ngăn, robot rời điểm lấy (IN_PROGRESS)');
  if(!(t.fails||[]).some(x=>x.arrT===t.arrivedT))add(t.arrivedT,'Robot tới khoa, mở ngăn');
  if(t.status==='completed'&&t.confirm&&t.confirm.mode==='sensor')add(t.confirm.t,'Cảm biến báo ngăn trống (COMPLETED)',t.slot?'ngăn '+t.slot:'');
  if(t.status==='completed'&&t.byHuman)add(t.doneT,'Người giao tay (COMPLETED_BY_HUMAN)',t.byHuman);
  if(t.status==='completed'&&!t.byHuman&&!(t.confirm&&t.confirm.mode==='sensor'))add(t.doneT,'Hoàn thành (COMPLETED)');
  if(t.status==='cancelled')add(t.cancelT,'Huỷ (CANCELLED)',t.cancelReason);
  return ev.sort((a,b)=>a[0]-b[0])}
function mInfoModal(d){const t=task(d.id);if(!t)return '<p>Không tìm thấy nhiệm vụ.</p>';const pk=pickupOf(t.type,t.floor);
  return `<h2>${t.id} · ${esc(tItem(t)||t.note||'')}</h2><div class="actions">${tsChip(t)}${priChip(t.priority)}${t.req?`<span class="mono muted">${t.req}${t.parts>1?` · phần ${t.part}/${t.parts}`:''}</span>`:''}</div>
  <div class="tbl-wrap"><table><tbody><tr><td class="muted">Lấy tại</td><td>${pk?esc(pk.name):'—'}</td></tr><tr><td class="muted">Giao tới</td><td>${esc(locName(t.dest))} · ${t.floor}</td></tr><tr><td class="muted">Robot · ngăn</td><td>${t.robotId||'—'}${t.slot?' · ngăn '+t.slot:''}</td></tr>${t.deadline?`<tr><td class="muted">Hạn giao</td><td>${t.deadline}</td></tr>`:''}${t.unote?`<tr><td class="muted">Ghi chú</td><td>${esc(t.unote)}</td></tr>`:''}${t.failReason?`<tr><td class="muted">Lý do giao không thành công</td><td>${esc(t.failReason)}</td></tr>`:''}${t.cancelReason?`<tr><td class="muted">Lý do huỷ</td><td>${esc(t.cancelReason)}</td></tr>`:''}</tbody></table></div>
  <h2 style="font-size:14px;margin:4px 0 0">Các lần đổi trạng thái</h2><div class="seq">${mTimeline(t).map(e=>`<div class="s tl"><span class="mono muted">${hhmm(e[0])}</span><span><b>${esc(e[1])}</b>${e[2]?` <span class="muted">· ${esc(e[2])}</span>`:''}</span></div>`).join('')}</div>
  <div class="actions" style="justify-content:flex-end"><button class="btn" data-act="close">Đóng</button></div>`}
/* ---- SC-13 Bản đồ trực tiếp ---- */
function feedHTML(){return S.events.slice().reverse().slice(0,60).map(e=>`<div class="e ${e.kind}"><span class="mono muted">${hhmm(e.t)}</span><span>${esc(e.text)}${e.kind==='draft'?' <button class="btn sm" data-act="nav" data-r="sc11">Mở kế hoạch</button>':e.kind==='file'?' <button class="btn sm" data-act="nav" data-r="sc10">Mở</button>':''}</span></div>`).join('')||'<p class="muted" style="margin:0">Chưa có sự kiện. Phát lệnh một kế hoạch để thấy robot đi giao.</p>'}
const mmss=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const awaitList=floor=>S.robots.filter(r=>r.await&&r.state==='stopped'&&(!floor||r.floor===floor));
const cargoShort=i=>({onboard:'Hàng đã lên robot',pickup:'Hàng còn ở điểm lấy',route:'Chuyến định kỳ',none:'Không chở hàng'}[i.cargo||'none']);
function liveInc(i,op){const r=robot(i.robotId),ph=phaseOf(i),h=i.human||{};
  const txt=ph==='self'?`robot tự xử lý lần ${r&&r.selfFix?Math.min(r.selfFix.tries+1,SELF_MAX):SELF_MAX}/${SELF_MAX}`:ph==='human'?`${esc(h.name||'')} đang giao tay ${durS(S.simT-(h.startT||S.simT))}`:`đề xuất: ${i.proposal?esc(ACT[i.proposal.action]):'—'}`;
  return `<div class="it" data-act="selIncGo" data-id="${i.id}" style="flex-direction:column;align-items:stretch;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px"><div style="min-width:0"><span style="white-space:nowrap"><b>${i.id}</b> · ${esc(i.robotId)}</span><div class="muted" style="font-size:12px">${INC[i.type]}${r?' · '+r.floor:''} · ${hhmm(i.time)}</div></div><span style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${sevChip(i)}${phaseChip(i)}</span></div>
   <div class="muted" style="font-size:12.5px">${cargoShort(i)} · ${txt}</div>
   <div class="actions">${op&&ph==='decide'?`<button class="btn sm pri" data-act="incAcceptLive" data-id="${i.id}">Chấp nhận đề xuất</button>`:''}<button class="btn sm" data-act="selIncGo" data-id="${i.id}">${op?(ph==='decide'?'Chọn cách khác':'Mở xử lý'):'Xem'}</button></div></div>`}
function pgLive(){
  const rs=S.robots.filter(r=>r.floor===S.floor),open=S.incidents.filter(i=>i.status==='open'),op=can(),aw=awaitList();
  const incCard=open.length?`<div class="card" style="padding:10px 12px;border-color:var(--crit)"><h2 style="padding:2px 4px 6px;color:var(--crit)">Sự cố đang mở (${open.length})</h2><div class="list">${open.map(i=>liveInc(i,op)).join('')}</div></div>`:'';
  const awCard=aw.length?`<div class="card" style="padding:10px 12px;border-color:var(--warn)"><h2 style="padding:2px 4px 6px">Đang chờ khoa lấy hàng (${aw.length})</h2><div class="list">${aw.map(r=>{const a=r.await,pct=Math.max(0,Math.min(100,r.stopLeft/a.timeout*100));
    return `<div class="it" data-act="robot" data-id="${r.id}" style="flex-direction:column;align-items:stretch;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px"><div style="min-width:0"><b>${r.id}</b> → ${esc(locName(a.dept))}<div class="muted" style="font-size:12px">${r.floor} · ${a.cells.filter(c=>c.done).length}/${a.cells.length} ngăn đã lấy</div></div><b class="num">${mmss(r.stopLeft)}</b></div><div class="bar"><i class="${pct<25?'low':pct<50?'mid':''}" style="width:${pct}%"></i></div>${cellsMini(a)}</div>`}).join('')}</div><p class="muted" style="font-size:12px;margin:6px 4px 0">Cảm biến ngăn xác nhận khi hàng được lấy ra. Hết giờ mà ngăn còn hàng, hệ thống báo Operator chọn chờ thêm hoặc cho đi tiếp; không phản hồi trong 2 phút thì robot tự đi tiếp (A1).</p></div>`:'';
  const stCard=`<div class="card" style="padding:10px 12px"><div class="trip-h" style="padding:2px 4px 6px"><h2 style="margin:0">Trạm sạc ${S.floor}</h2><button class="btn sm" data-act="nav" data-r="sc18">Chi tiết</button></div><div class="list">${S.locs.filter(l=>l.floor===S.floor&&isStation(l)).map(l=>{const g=chargingAt(l.code),p=stPorts(l);return `<div class="it" style="cursor:default"><div style="min-width:0"><b style="font-size:13px">${esc(l.name)}</b><div class="muted" style="font-size:12px">${g.length?g.map(x=>x.id).join(', ')+' đang sạc':'không có robot sạc'}</div></div><span class="chip ${g.length>=p?'warn':g.length?'acc':'ok'}">${g.length}/${p}</span></div>`}).join('')||'<p class="muted" style="padding:0 4px">Tầng chưa có trạm sạc.</p>'}</div></div>`;
  return head('sc13',`Vị trí, pin và hành trình của từng robot, cập nhật liên tục. Robot đi theo đường ngắn nhất trên đồ thị bản đồ. Vòng tròn đánh số là điểm dừng còn lại. Robot có sự cố có vòng và nhãn riêng; người được cử tới xử lý hiện bên cạnh robot.${S.role==='sup'?' Bạn đang xem ở chế độ chỉ xem.':''}`,
    `${op?`<button class="btn" data-act="nav" data-r="sc10">Tạo nhiệm vụ</button><button class="btn pri" data-act="nav" data-r="sc11">Điều phối (${S.tasks.filter(isPend).length})</button>`:''}<label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-chg="graph" ${S.showGraph?'checked':''}>Hiện đồ thị đường đi</label>`)+floorTabs()+
  (S.plan&&S.plan.trips.length&&op?`<div class="note">Có kế hoạch chờ phát lệnh (${S.plan.trips.length} chuyến). <button class="btn sm pri" data-act="nav" data-r="sc11">Mở kế hoạch</button></div>`:'')+
  `<div class="grid g-map"><div style="display:flex;flex-direction:column;gap:14px;min-width:0"><div><div class="map-wrap" id="live-map">${mapSVG(S.floor)}</div>${legend(true)}</div>
   <div class="card"><h2>Nhật ký vận hành</h2><div class="feed" id="feed">${feedHTML()}</div></div></div>
   <div style="display:flex;flex-direction:column;gap:14px;align-self:start;min-width:0">${incCard}${awCard}
   <div class="card" style="padding:8px 12px"><h2 style="padding:6px 4px 0">Robot ${S.floor}</h2><div class="list">
   ${rs.map(r=>{const tr=trip(r.tripId);const st=tr?tr.stops[tr.idx]:null;const inc=S.incidents.find(i=>i.robotId===r.id&&i.status==='open');
     const sub=inc?`${inc.id} · ${INC[inc.type]}`:r.await&&r.state==='stopped'?`Chờ khoa lấy hàng ${mmss(r.stopLeft)}`:r.state==='charging'&&r.station?`Đang sạc tại ${esc(locName(r.station))}`:st?`Tới: ${esc(locName(st.loc))}`:r.connected?esc(locName(r.home)):'Không nhận được trạng thái';
     return `<div class="it" data-act="robot" data-id="${r.id}"><div style="min-width:0">${rtChip(r.type).replace(r.type,r.id)}<div class="muted" style="font-size:12px">${sub}</div></div><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">${rsChip(r)}${inc?phaseChip(inc):''}<div style="width:70px">${batBar(r.battery)}</div></div></div>`}).join('')}
   </div></div>${stCard}</div></div>`;
}
function pgMqtt(){
  const list=S.mqtt.filter(m=>S.mqttState||!(m.payload.status&&!m.payload.event&&m.payload.status!=='IDLE')).slice().reverse().slice(0,80);
  return head('mqtt','Màn kỹ thuật, không phải màn của Operator: cho cả nhóm thấy backend nói chuyện với robot ra sao. Định dạng chỉ là <b>minh hoạ</b>; hợp đồng chính thức do người phụ trách tích hợp robot chốt.',
    `<label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-chg="mqttState" ${S.mqttState?'checked':''}>Hiện cả trạng thái định kỳ</label>`)+
  `<div class="card tbl-wrap"><table><thead><tr><th>Giờ</th><th>Chiều</th><th>Topic</th><th>Nội dung</th></tr></thead><tbody>
  ${list.map(m=>`<tr><td class="mono nw">${hhmmss(m.t)}</td><td class="nw">${m.dir}</td><td class="mono">${esc(m.topic)}</td><td><pre class="json">${esc(JSON.stringify(m.payload))}</pre></td></tr>`).join('')||'<tr><td colspan="4" class="muted">Chưa có tin nhắn. Phát lệnh một kế hoạch để thấy lệnh order.</td></tr>'}
  </tbody></table></div>`;
}
/* ---- SC-14 Chi tiết robot ---- */
function pgRobot(){
  const r=robot(S.selRobot)||S.robots[0];if(!r)return head('sc14','')+`<div class="empty">Chưa có robot nào trong đội.</div>`;const tr=trip(r.tripId);const op=can();
  const evs=S.logs.filter(l=>l.obj.includes(r.id)).slice(-6).reverse();
  return head('sc14',`${RTYPE[r.type].name} · ${r.floor} · trạm ${esc(locName(r.home))}`,
    `<button class="btn" data-act="nav" data-r="sc13">← Bản đồ</button>`)+
  `<div class="kpis">
    <div class="kpi"><span>Robot</span><b style="font-size:22px">${r.id}</b>${rsChip(r)}</div>
    <div class="kpi"><span>Pin</span><b>${Math.round(r.battery)}%</b>${batBar(r.battery)}</div>
    <div class="kpi"><span>Tốc độ</span><b>${r.connected&&(r.state==='moving'||r.state==='returning')?spd(r).toFixed(1):'0.0'} m/s</b><span>Ngăn: ${r.slots||'—'}</span></div>
    ${loadKpi(r)}
    <div class="kpi"><span>Trạng thái gửi lần cuối</span><b>${r.connected?'< 1 s':Math.round(S.simT-r.lastSeen)+' s'}</b><span>${r.connected?'MQTT rmms/v1/'+r.id+'/state':'Quá '+S.config.timeout+' s → sự cố'}</span></div></div>
  ${r.suspended?`<div class="note warn">${r.state==='suspended'?'Robot đang tạm ngưng, không nhận việc mới. Administrator kích hoạt lại ở màn Robot.':'Robot sẽ tạm ngưng sau khi hoàn thành chuyến và về trạm.'}</div>`:''}
  ${slotsCard(r)}
  ${r.state==='charging'&&r.station?`<div class="note ok" style="margin:12px 0">${r.id} đang sạc tại <b>${esc(locName(r.station))}</b> (${chargingAt(r.station).length}/${stPorts(loc(r.station))} cổng)${r.station!==r.home?`, không phải trạm nhà (${esc(locName(r.home))}) vì trạm nhà đã đầy`:''}. <a href="#" data-act="nav" data-r="sc18">Xem trạm sạc</a></div>`:''}
  ${perfStrip(r)}
  <div class="grid g2">
    <div class="card"><h2>Chuyến hiện tại</h2>${tr?`<div class="muted" style="margin-bottom:6px"><span class="mono">${tr.id}</span> · ${tr.kind==='WASTE'?'Gom rác':tr.kind==='CLEAN'?'Lau hành lang':'Giao hàng'} · bắt đầu ${hhmm(tr.start)}</div>
      <div class="seq">${tr.stops.map((st,i)=>`<div class="s ${st.done?'done':i===tr.idx?'cur':''}"><span class="n">${st.done?'✓':i+1}</span><span>${st.kind==='pickup'?'Lấy hàng · ':st.kind==='return'?'Trả hàng · ':''}<b>${esc(locName(st.loc))}</b>${st.taskIds.length&&st.kind!=='pickup'?` <span class="mono muted">${st.taskIds.join(', ')}</span>`:''}</span><span class="muted num">${st.done?hhmm(st.doneT):i===tr.idx?(r.await?'chờ khoa lấy hàng '+mmss(r.stopLeft):r.state==='stopped'?'đang dừng':'đang tới'):''}</span></div>`).join('')}</div>`:`<div class="empty">Không có chuyến. Robot ${r.state==='idle'?'đang chờ ở trạm':'—'}.</div>`}</div>
    <div class="card"><h2>Bản đồ</h2><div class="map-wrap">${mapSVG(r.floor)}</div></div>
  </div>
  <div class="grid g2">
    <div class="card"><h2>Sự kiện gần đây</h2>${evs.length?`<div class="list">${evs.map(e=>`<div class="it" style="cursor:default"><span><span class="mono muted">${e.t}</span> ${esc(e.act)}</span><span class="muted" style="font-size:12.5px;text-align:right">${esc(e.obj)}</span></div>`).join('')}</div>`:'<p class="muted">Chưa có.</p>'}</div>
    ${op?`<div class="card"><h2>Thao tác (UC-18)</h2><div class="actions">
      <button class="btn" data-act="rCharge" data-id="${r.id}" ${!r.connected||r.state==='charging'||r.tripId||r.suspended?'disabled':''}>Gửi đi sạc</button>
      <button class="btn" data-act="rMaint" data-id="${r.id}" ${r.tripId||r.state==='maintenance'||r.suspended?'disabled':''}>Gửi bảo trì</button>
      <button class="btn" data-act="rBack" data-id="${r.id}" ${r.state!=='maintenance'||!r.connected||r.suspended?'disabled':''}>Đưa về hoạt động</button></div>
      <p class="muted" style="font-size:12.5px">Robot đang có chuyến thì không gửi sạc/bảo trì trực tiếp — xử lý qua sự cố để không mất nhiệm vụ.</p>
      <h2 style="margin-top:14px">Giả lập (chỉ có trong prototype)</h2><div class="actions">
      ${r.connected?`<button class="btn sim" data-act="simDisc" data-id="${r.id}">Ngắt kết nối robot</button>`:`<button class="btn sim" data-act="simConn" data-id="${r.id}">Kết nối lại</button>`}
      <button class="btn sim" data-act="simFault" data-id="${r.id}" ${!r.connected?'disabled':''}>Robot báo lỗi</button>
      <button class="btn sim" data-act="simLow" data-id="${r.id}" ${!r.connected?'disabled':''}>Pin còn 15%</button>
      <button class="btn sim" data-act="simObst" data-o="ok" data-id="${r.id}" ${!r.connected||!['moving','returning'].includes(r.state)?'disabled':''}>Vật cản (tự vượt được)</button>
      <button class="btn sim" data-act="simObst" data-o="fail" data-id="${r.id}" ${!r.connected||!['moving','returning'].includes(r.state)?'disabled':''}>Vật cản (bị chặn)</button></div>
      <p class="muted" style="font-size:12.5px">Đường đông, đi sai hướng và các tổ hợp khác: dùng khung “Giả lập sự cố” ở Trung tâm sự cố.</p></div>`
    :`<div class="card"><h2>Thao tác</h2><p class="muted">Supervisor chỉ xem, không có quyền vận hành (BR-30).</p></div>`}
  </div>`;
}

/* ---- SC-15 Lịch định kỳ ---- */
function pgSched(){
  const op=can();
  return head('sc15',op?'Robot gom rác và robot lau hành lang chỉ chạy theo lịch ở đây. Tới giờ hệ thống tự tạo nhiệm vụ và giao cho robot của tầng.':'Lịch chạy của robot gom rác và robot lau hành lang. Bạn đang xem ở chế độ chỉ xem.',
    op?`<button class="btn pri" data-act="modal" data-k="sched">Tạo lịch</button>`:'')+
  `<div class="card tbl-wrap"><table><thead><tr><th>Mã</th><th>Loại</th><th>Tầng</th><th>Robot</th><th>Giờ chạy</th><th>Lặp lại</th><th>Lần gần nhất</th><th>${op?'Bật':'Trạng thái'}</th>${op?'<th></th>':''}</tr></thead><tbody>
  ${S.schedules.map(s=>{const r=schedRobot(s),m=MTYPE[s.type];return `<tr><td class="mono">${s.id}</td><td>${rtChip(m.robot).replace(m.robot,m.name)}${m.enabled?'':' <span class="chip warn plain">loại đang tắt</span>'}</td><td>${s.floor}</td><td>${r?r.id:'<span class="chip warn plain">chưa có robot</span>'}</td><td class="num"><b>${s.time}</b></td><td>${s.rec}</td><td class="muted">${esc(s.last)}</td>
    <td>${op?`<button class="btn sm" data-act="schedToggle" data-id="${s.id}">${s.on?'Đang bật':'Đang tắt'}</button>`:`<span class="chip ${s.on?'ok':''}">${s.on?'Đang bật':'Đang tắt'}</span>`}</td>${op?`<td><button class="btn sm sim" data-act="schedRun" data-id="${s.id}">Chạy thử ngay</button></td>`:''}</tr>`}).join('')}
  </tbody></table></div>
  <div class="note">Nếu tới giờ mà robot đang bận hoặc pin dưới ${S.config.lowBat}%, nhiệm vụ chờ tối đa ${S.config.schedWait} phút rồi báo Operator (BR-21).${op?' Lịch <b>LD-04</b> (gom rác F3 lúc 09:20) sẽ tự chạy khi đồng hồ giả lập tới giờ.':''}</div>`;
}

/* ---- SC-16 Trung tâm sự cố ---- */
const ACT = {REASSIGN:'Giao lại cả chuyến cho robot thay thế',REQUEUE:'Đưa về hàng đợi (ưu tiên cao, RESCHEDULED)',FAIL:'Đánh dấu thất bại (ghi lý do)',CHARGE:'Gửi robot về sạc',MAINTENANCE:'Gửi robot đi bảo trì',NOTIFY:'Ghi nhận',HUMAN:'Cử Operator đến giao tay',RESUME:'Đường đã thông, cho robot chạy tiếp',WAIT_MORE:'Chờ thêm',GO_ON:'Cho robot đi tiếp (ghi giao không thành công)',GO_PARTIAL:'Đi với phần đã có, đơn thiếu về hàng chờ',WAIT_CONN:'Chờ robot kết nối lại',AS_FAULT:'Coi như robot hỏng, xử lý theo B1/B2',BROKER_UP:'Broker đã chạy lại, kết nối lại các robot'};
const MIS_A=['WAIT_MORE','GO_ON','GO_PARTIAL','WAIT_CONN','AS_FAULT','BROKER_UP'];
const PHASE={self:['Robot tự xử lý','warn'],decide:['Chờ Operator','crit'],human:['Đang giao tay','acc'],done:['Đã xử lý','ok']};
const phaseOf=i=>i.status!=='open'?'done':(i.phase||'decide');
const sevOf=i=>i.selfFailed?'crit':(INC_SEV[i.type]||'warn');
const sevChip=i=>`<span class="chip ${sevOf(i)==='crit'?'crit':sevOf(i)==='warn'?'warn':''}">${SEV[sevOf(i)]}</span>`;
const phaseChip=i=>{const [x,k]=PHASE[phaseOf(i)];return `<span class="chip ${k}">${x}</span>`};
function cargoText(i){const r=robot(i.robotId);const pk=i.pickup?esc(locName(i.pickup)):'điểm lấy hàng';
  return {onboard:`<b>Hàng đã lên robot.</b> Robot đã dừng xong ở ${pk}, hàng đang nằm trong robot${r?' '+r.id:''}.`,pickup:`<b>Hàng còn ở điểm lấy hàng</b> (${pk}). Robot chưa lấy hàng nên hàng chưa bị ảnh hưởng.`,route:`<b>Chuyến định kỳ, không chở hàng.</b> Còn ${(i.left||[]).length} điểm chưa đi qua.`,none:'<b>Robot không chở hàng</b> (không còn điểm giao nào).'}[i.cargo||'none']}
function cargoWhy(i){const t=i.type;
  if(t==='NOT_RECEIVED')return 'A1: Operator gọi khoa kiểm tra rồi chọn chờ thêm hoặc cho robot đi tiếp. Không phản hồi trong 2 phút thì robot tự đi tiếp. Đơn còn hàng ghi DELIVERY_FAILED (người nhận vắng), robot giao nốt các điểm còn lại rồi mang hàng về điểm lấy; sau đó Operator chọn giao lại hoặc huỷ ở Hàng chờ.';
  if(t==='WRONG_SLOT')return 'A4 (đề xuất): Operator gọi khoa để xác nhận, rồi cử người mang hàng giao bù cho đúng khoa. Đơn đó ghi COMPLETED_BY_HUMAN.';
  if(t==='PICKUP_SHORT')return 'A5 (đề xuất): chờ thêm để kho xếp nốt, hoặc đi với phần đã có và đưa đơn thiếu về hàng chờ. Không phản hồi thì robot đứng chờ tại chỗ.';
  if(t==='DISCONNECTED'&&!i.asFault)return 'B5 (chưa chốt): chưa quy định mất kết nối bao lâu thì coi như robot hỏng. Robot kết nối lại thì sự cố tự đóng; chờ quá lâu thì Operator chọn xử lý như robot hỏng (B1/B2).';
  if(t==='LOW_BATTERY'&&!i.asFault)return 'B6 (chưa chốt): robot vẫn chạy nốt chuyến rồi về sạc. Operator có thể chọn xử lý như robot hỏng nếu thấy không kịp.';
  if(t==='NO_ROUTE'&&!i.asFault)return 'B4 (đề xuất): robot dừng ở điểm gần nhất. Khi đoạn đường được mở lại thì cho robot chạy tiếp; không mở được thì xử lý như robot hỏng (B1/B2).';
  return {onboard:'B2: robot khác không lấy lại được hàng trong robot hỏng và không xuất kho lần 2, nên cử người tới lấy hàng ra giao tay. Lấy hết hàng rồi robot mới đi bảo trì.',pickup:'B1: có robot cùng loại rảnh thì hệ thống tự giao cả chuyến, chạy lại từ điểm lấy. Không có thì Operator chọn cử người giao tay hoặc trả về hàng chờ với ưu tiên cao.',route:'Giao phần điểm còn lại cho robot cùng loại, hoặc cử người làm nốt. Bỏ lượt này thì lịch kế tiếp vẫn chạy.',none:'Không có hàng cần xử lý, chỉ cần đưa robot đi bảo trì hoặc sạc.'}[i.cargo||'none']}
function misText(i){const r=robot(i.robotId);
  if(i.type==='NOT_RECEIVED'){const a=r&&r.await;return `<b>${r?r.id:''} đang đứng ở ${esc(locName(i.stopLoc))}</b>, ${i.remaining.length} ngăn vẫn còn hàng.${i.status==='open'&&a&&a.alertId===i.id?` Không chọn trong <b>${mmss(r.stopLeft)}</b> thì robot tự đi tiếp.`:''}`}
  if(i.type==='WRONG_SLOT'){const t=task(i.remaining[0]);return t?`<b>Ngăn ${t.slot} (${t.id}: ${esc(tItem(t))}) của ${esc(locName(t.dest))}</b> bị lấy ra ở ${esc(locName(i.stopLoc))}. Robot vẫn đi tiếp; tới ${esc(locName(t.dest))} ngăn đó đã trống nên robot bỏ qua.`:''}
  if(i.type==='PICKUP_SHORT')return `<b>${r?r.id:''} đang đứng ở ${esc(locName(i.pickup))}</b>. ${i.remaining.map(id=>{const t=task(id);return t?'Ngăn '+t.slot+' ('+id+')':id}).join(', ')} chưa có hàng. Không phản hồi thì robot đứng chờ tại chỗ.`;return ''}
function incOpts(i){const t=i.type;
  if(t==='NOT_RECEIVED'||t==='PICKUP_SHORT')return t==='NOT_RECEIVED'?['GO_ON','WAIT_MORE']:['WAIT_MORE','GO_PARTIAL'];if(t==='WRONG_SLOT')return ['HUMAN'];
  if(t==='DISCONNECTED'&&!i.asFault)return ['WAIT_CONN','AS_FAULT'];if(t==='LOW_BATTERY'&&!i.asFault)return ['NOTIFY','AS_FAULT'];if(t==='NO_ROUTE'&&!i.asFault)return ['RESUME','AS_FAULT'];
  if(t==='BROKER_DOWN')return ['BROKER_UP'];if(SYS_T.includes(t))return ['NOTIFY'];
  return i.cargo==='onboard'?['HUMAN']:i.cargo==='pickup'?['REQUEUE','HUMAN']:i.cargo==='route'?['REASSIGN','HUMAN']:['MAINTENANCE','CHARGE']}
function pgInc(){
  const sup=!can(),open=S.incidents.filter(i=>i.status==='open'),done=S.incidents.filter(i=>i.status!=='open'),f=S.incF||'open',cat=i=>i.cat||catOf(i.type);
  const F=[['open','Đang mở',open],['ROBOT','Robot',S.incidents.filter(i=>cat(i)==='ROBOT')],['MISSION','Nhiệm vụ',S.incidents.filter(i=>cat(i)==='MISSION')],['SYSTEM','Hệ thống',S.incidents.filter(i=>cat(i)==='SYSTEM')],['all','Tất cả',S.incidents]];
  const cur=F.find(x=>x[0]===f)||F[0];const list=[...cur[2]].sort((a,b)=>((a.status==='open'?0:1)-(b.status==='open'?0:1))||(b.time-a.time));
  const sel=S.incidents.find(i=>i.id===S.selInc)||open[0]||list[0]||null;
  const IS=incStats(liveDay().incs);const byHand=S.tasks.filter(t=>t.byHuman).length;
  return head('sc16',sup?'Theo dõi cảnh báo, sự cố và cách Operator xử lý. Bạn đang xem ở chế độ chỉ xem.':'Cảnh báo về robot, nhiệm vụ và hệ thống, xử lý theo tài liệu “Sự cố và luồng xử lý” 05/11. Sự cố robot xử lý theo việc hàng đã lên xe hay chưa; nhiệm vụ đã phát lệnh không bị huỷ.')+
  (sup?`<div class="kpis">${kpi('Đang mở',open.length,open.length?`lâu nhất ${durS(S.simT-Math.min(...open.map(i=>i.time)))}`:'không có',{color:open.length?'var(--crit)':null})}${kpi('Đã xử lý',done.length,done.length?`${IS.op} do Operator · ${IS.auto} hệ thống hoặc robot tự đóng`:'chưa có')}${kpi('Thời gian xử lý TB',IS.avgOp==null?'—':durF(IS.avgOp),IS.avgOp==null?'chưa có sự cố do Operator xử lý':'Operator xử lý, từ lúc phát hiện')}${kpi('Giao tay',byHand,'nhiệm vụ COMPLETED_BY_HUMAN')}${kpi('Tổng',S.incidents.length,'trong ngày')}</div>`:'')+
  `<div class="grid g-map"><div class="card">${sel?incDetail(sel):`<div class="empty">${sup?'Không có cảnh báo nào.':'Không có cảnh báo đang mở. Dùng khung “Giả lập tình huống” bên dưới để tạo từng trường hợp.'}</div>`}</div>
   <div class="card" style="padding:8px 12px"><div class="tabs" style="padding:6px 2px 8px">${F.map(([k,v,ar])=>`<button class="${f===k?'on':''}" data-act="incF" data-k="${k}">${v} <span class="muted">${ar.length}</span></button>`).join('')}</div><div class="list">${list.map(i=>incRow(i,sel)).join('')||'<p class="muted" style="padding:0 4px">Không có.</p>'}</div></div></div>`+(sup?'':simPanel())+docTable();
}
function docTable(){const R=[['A1','Người nhận vắng','part','Bật “Có khoa không lấy hàng” trên thanh prototype (khoảng 1/7 đơn)'],['A2','Lấy hàng nhưng quên bấm nút','ok','Tự xảy ra: khoảng 1/5 ngăn khoa quên bấm nút, robot tự đi sau 15 giây'],['A3','Bấm nút khi ngăn còn hàng','ok','Giả lập: “Bấm nút khi ngăn còn hàng”'],['A4','Lấy nhầm ngăn của điểm khác','prop','Giả lập: “Khoa lấy nhầm ngăn của điểm sau”'],['A5','Điểm lấy chưa xếp đủ hàng','prop','Giả lập: “Điểm lấy chưa xếp đủ hàng”'],
  ['B1','Robot hỏng khi chưa lấy hàng','ok','Giả lập “Robot báo lỗi” ngay sau khi phát lệnh'],['B2','Robot hỏng khi đã lấy hàng','ok','Giả lập “Robot báo lỗi” sau khi robot rời điểm lấy'],['B3','Robot bị chặn đường','ok','Giả lập vật cản, đường đông, đi sai hướng; chọn tự xử lý thành công hay thất bại'],['B4','Không còn đường đi','prop','Giả lập: “Không còn đường đi”'],['B5','Robot mất kết nối','none','Giả lập: “Mất kết nối”, kết nối lại ở màn Chi tiết robot'],['B6','Pin yếu giữa chuyến','none','Giả lập: “Pin còn 15%” (cảnh báo) hoặc “Pin còn 8%” (đề xuất cũ: coi là sự cố)'],['B7','Hai robot gặp nhau trên một đoạn','none','Giả lập “B7”; chưa có luật, prototype cho robot đến sau dừng chờ rồi đi tiếp'],
  ['C1–C3','Dòng import sai, vượt định mức ngăn, món không chở bằng robot','ok','Màn Tạo nhiệm vụ, file mẫu có sẵn dòng lỗi'],['C4','Operator tạo nhầm','ok','Hàng chờ: Sửa / Huỷ khi chưa phát lệnh'],['C5','Không có robot rảnh','part','Đơn nằm ở Hàng chờ, điểm ưu tiên tăng theo thời gian chờ'],['E1','Tới giờ lịch mà không có robot','none','Giả lập “E1”, hoặc lịch định kỳ chờ robot quá hạn'],['E2','Trạm sạc đầy','none','Robot chờ cổng sạc (màn Trạm sạc)'],['E3','AI Scheduler không phản hồi','none','Giả lập “E3” hoặc bật “AI không phản hồi” trên thanh prototype'],['E4','MQTT broker ngừng chạy','none','Giả lập “E4”: mọi robot mất kết nối, Operator xác nhận broker chạy lại']];
  return `<details class="card tbl-wrap" style="margin-top:14px"><summary><b>Tình huống theo tài liệu “Sự cố và luồng xử lý” 05/11</b> <span class="muted">· cách tạo từng tình huống trong prototype</span></summary><table style="margin-top:10px"><thead><tr><th>Mã</th><th>Tình huống</th><th>Trạng thái tài liệu</th><th>Tạo trong prototype</th></tr></thead><tbody>${R.map(([c,n,st,h])=>`<tr><td class="mono nw">${c}</td><td>${n}</td><td><span class="chip ${DOCST[st][1]} plain">${DOCST[st][0]}</span></td><td class="muted" style="font-size:12.5px">${h}</td></tr>`).join('')}</tbody></table><p class="muted" style="font-size:12.5px;margin:8px 0 0">Nhóm D (bản đồ) thuộc màn của Administrator.</p></details>`}
function incRow(i,sel){const [c]=docOf(i);return `<div class="it" data-act="selInc" data-id="${i.id}" style="${sel&&sel.id===i.id?'background:var(--surface-2)':''}"><div style="min-width:0"><b>${i.id}</b> · ${esc(i.robotId)} <span class="mono muted" style="font-size:11.5px">${c}</span><div class="muted" style="font-size:12px">${CAT[i.cat||catOf(i.type)]} · ${INC[i.type]} · ${hhmm(i.time)}</div></div><span style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${i.status==='open'?sevChip(i):''}${phaseChip(i)}</span></div>`}
function incDetail(i){
  const r=robot(i.robotId),ts=i.remaining.map(task).filter(Boolean),op=can(),ph=phaseOf(i),isRobot=!!r;
  const head2=`<div class="trip-h"><h2 style="margin:0">${i.id} · ${INC[i.type]}${i.selfFailed?' (không tự xử lý được)':''}</h2><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${i.status==='open'?sevChip(i):''}${phaseChip(i)}</span></div><div class="actions" style="margin-top:6px">${docChip(i)}<span class="muted" style="font-size:12px">${esc(DOC_NOTE[docOf(i)[0].slice(0,2)]||'')}</span></div>
   <p class="muted" style="margin:4px 0 12px">${r?`Robot <a href="#" data-act="robot" data-id="${i.robotId}">${i.robotId}</a>`:(i.robotId&&i.robotId!=='—'?`Robot ${esc(rname(i.robotId))}`:'Thành phần hệ thống')} · phát hiện lúc ${hhmmss(i.time)}${i.status==='open'?` · đã mở ${durS(S.simT-i.time)}`:i.resolvedT!=null?` · xử lý sau ${durS(i.resolvedT-i.time)}`:''}${i.type==='DISCONNECTED'?` · không nhận được trạng thái quá ${S.config.timeout} s hoặc broker phát Last Will`:''}</p>`;
  const cargo=MIS_T.includes(i.type)?`<div class="note" style="margin-bottom:10px">${misText(i)}</div>`:isRobot&&(i.cargo||ts.length)?`<div class="note" style="margin-bottom:10px">${cargoText(i)}</div>`:'';
  const rem=ts.length&&i.cargo!=='route'?`<h2>Điểm chưa giao (${ts.length})</h2><div class="seq" style="margin-bottom:12px">${ts.map((t,k)=>`<div class="s"><span class="n">${k+1}</span><span><b>${esc(locName(t.dest))}</b> <span class="mono muted">${t.id}</span></span><span>${priChip(t.priority)}</span></div>`).join('')}</div>`:(i.cargo==='route'&&(i.left||[]).length?`<h2>Điểm chưa đi qua (${i.left.length})</h2><div class="seq" style="margin-bottom:12px">${i.left.map((l,k)=>`<div class="s"><span class="n">${k+1}</span><span><b>${esc(locName(l))}</b></span><span></span></div>`).join('')}</div>`:'');
  const line=(i.tl&&i.tl.length)?`<h2 style="margin-top:14px">Diễn biến</h2><div class="seq">${i.tl.map(x=>`<div class="s tl"><span class="mono muted">${hhmmss(x.t)}</span><span>${esc(x.text)}${x.who&&x.who!==SYS?` <span class="muted">· ${esc(x.who)}</span>`:''}</span></div>`).join('')}</div>`:'';
  if(ph==='done')return head2+cargo+rem+`<div class="note ok">${esc(i.resolution)} — ${esc(i.by||'')}</div>`+line;
  if(ph==='self'){const f=r&&r.selfFix,st=SELF_STEPS[i.type],tr=f?f.tries:SELF_MAX;
    return head2+`<div class="note warn"><b>Robot đang tự xử lý, chưa cần Operator can thiệp.</b> Thử tối đa ${SELF_MAX} lần. Nếu vẫn không được, nhiệm vụ dừng lại và robot chuyển sang ERROR/BLOCKED.</div>
    <div class="seq" style="margin:10px 0">${st.map((s,k)=>`<div class="s ${k<tr?'done':k===tr?'cur':''}"><span class="n">${k<tr?'✓':k+1}</span><span>Lần ${k+1}: ${s}</span><span class="muted num">${k===tr&&f?Math.max(0,Math.ceil(f.left))+' s':''}</span></div>`).join('')}</div>`+cargo+line}
  if(ph==='human'){const h=i.human||{};
    return head2+cargo+rem+`<div class="note"><b>${esc(h.name)}</b> ${h.mode==='deliver'?'đang tới chỗ robot, lấy hàng trong robot và giao các điểm còn lại bằng tay':h.mode==='pickup'?'đang tới điểm lấy hàng, lấy hàng và giao tay':h.mode==='fix'?'đang mang hàng bị lấy nhầm giao bù cho đúng khoa':'đang làm nốt các điểm còn lại'} · đã đi ${durS(S.simT-h.startT)}. Giao xong, Operator xác nhận để đóng sự cố; nhiệm vụ ghi kết quả COMPLETED_BY_HUMAN.</div>
    ${op?`<div class="actions" style="margin-top:8px">${i.type==='WRONG_SLOT'?`<button class="btn pri" data-act="incHumanDone" data-id="${i.id}">Đã giao bù xong</button></div>`:`<button class="btn pri" data-act="incHumanDone" data-id="${i.id}" data-after="${i.type==='LOW_BATTERY'?'CHARGE':'MAINT'}">Đã lấy hết hàng và giao tay xong, robot ${i.type==='LOW_BATTERY'?'về sạc':'đi bảo trì'}</button></div><p class="muted" style="font-size:12.5px">Không xuất kho lần 2. Lấy hết hàng ra khỏi robot rồi robot mới đi${i.type==='LOW_BATTERY'?' sạc':' bảo trì'} (B2).</p>`}`:`<div class="note warn" style="margin-top:8px">Đang chờ Operator xác nhận. Supervisor chỉ xem (BR-30).</div>`}`+line}
  const p=i.proposal||{action:'NOTIFY'},opts=incOpts(i),sp=r?spare(r):null;
  return head2+cargo+rem+`<div class="note"><b>Đề xuất:</b> ${actLabel(i,p.action)}${p.target&&robot(p.target)?` → <b>${p.target}</b> (cùng loại, cùng tầng, đang rảnh, pin ${Math.round(robot(p.target).battery)}%)`:''}${p.action==='REQUEUE'?' — không còn robot cùng loại rảnh trên tầng (BR-24); có thể thay bằng cử người tới giao tay':''}${p.action==='HUMAN'&&i.cargo==='route'?' — không còn robot cùng loại rảnh':''}</div>
   <p class="muted" style="font-size:12.5px;margin:6px 0">${cargoWhy(i)}</p>
   ${op?`<div class="actions" style="margin-top:8px"><button class="btn pri" data-act="incAccept" data-id="${i.id}">Chấp nhận đề xuất</button>
   ${opts.filter(o=>o!==p.action).map(o=>`<button class="btn" data-act="${o==='FAIL'?'incFailAsk':'incOther'}" data-id="${i.id}" data-a="${o}" ${o==='REASSIGN'&&!sp?'disabled title="Không có robot cùng loại đang rảnh"':''}>${actLabel(i,o)}</button>`).join('')}</div>`:`<div class="note warn" style="margin-top:8px">Đang chờ Operator xử lý. Supervisor chỉ xem (BR-30).</div>`}`+line;
}
/* ---- Giả lập tình huống: chọn tình huống, hệ thống tự chọn robot phù hợp; chưa có thì tạo chuyến mẫu và tua nhanh ---- */
const SCN=[
 ['A1','A','A1 · Người nhận vắng (hết giờ ngăn vẫn còn hàng)','await'],['A2','A','A2 · Khoa lấy hàng nhưng quên bấm nút','await'],['A3','A','A3 · Bấm nút khi ngăn còn hàng','await'],
 ['A4','A','A4 · Khoa lấy nhầm ngăn của điểm sau','later'],['A5','A','A5 · Điểm lấy chưa xếp đủ hàng','pickup'],
 ['B1','B','B1 · Robot hỏng khi chưa lấy hàng, có robot thay thế','pickup'],['B1N','B','B1 · Robot hỏng khi chưa lấy hàng, không có robot thay thế','pickup'],['B2','B','B2 · Robot hỏng khi đã lấy hàng','loaded'],
 ['B3OK','B','B3 · Vật cản, robot tự vượt được','moving'],['B3F','B','B3 · Vật cản, robot không tự xử lý được','moving'],['B3C','B','B3 · Đường đông / tắc','moving'],['B3W','B','B3 · Robot đi sai hướng','moving'],
 ['B4','B','B4 · Không còn đường đi','moving'],['B5','B','B5 · Mất kết nối khi đang chạy chuyến','running'],['B5I','B','B5 · Mất kết nối khi đang rảnh','idle'],
 ['B6','B','B6 · Pin còn 15% giữa chuyến','running'],['B6C','B','B6 · Pin còn 8% giữa chuyến','running'],['B7','B','B7 · Hai robot gặp nhau trên một đoạn','moving'],['BI','B','Robot rảnh báo lỗi (không chở hàng)','idle'],
 ['E1','E','E1 · Tới giờ lịch mà không có robot','none'],['E3','E','E3 · AI Scheduler không phản hồi','none'],['E4','E','E4 · MQTT broker ngừng chạy','none']];
const SCN_G={A:'A. Giao nhận hàng',B:'B. Robot gặp sự cố',E:'E. Lịch, sạc, hệ thống'};
const NEED={await:'robot đang đứng ở khoa chờ lấy hàng',later:'robot đang chờ ở khoa và còn ngăn của điểm sau',pickup:'robot vừa nhận chuyến, chưa rời điểm lấy',loaded:'robot đã lấy hàng, đang đi giao',moving:'robot đang di chuyển trong chuyến giao hàng',running:'robot đang chạy chuyến giao hàng',idle:'robot đang rảnh ở trạm',none:'không cần chọn robot'};
const scnOf=k=>SCN.find(x=>x[0]===k)||SCN[0];
const isDel=r=>{const t=trip(r.tripId);return !!(t&&['DELIVERY','REASSIGN'].includes(t.kind)&&t.status==='active')};
function scnOk(r,need){if(!r||!r.connected||r.suspended||offFloor(r))return false;if(need==='idle')return r.state==='idle'&&!robotOpenInc(r);if(need==='none')return true;if(robotOpenInc(r)||!isDel(r))return false;
  const tr=trip(r.tripId),st=tr.stops[tr.idx],pk=tr.stops.find(s=>s.kind==='pickup');
  if(need==='running')return ['moving','stopped'].includes(r.state);if(need==='moving')return r.state==='moving';
  if(need==='pickup')return !!(pk&&!pk.done&&st===pk&&!r.short&&!r.shortNext);
  if(need==='loaded')return !!(pk&&pk.done&&r.state==='moving'&&tr.stops.slice(tr.idx).some(s=>s.kind==='drop'));
  if(need==='await')return !!(r.await&&r.state==='stopped'&&!r.await.alertId&&r.await.cells.some(c=>!c.done));
  if(need==='later')return scnOk(r,'await')&&tr.stops.slice(tr.idx+1).some(s=>s.kind==='drop'&&s.taskIds.some(id=>{const t=task(id);return t&&t.status==='in_progress'&&!t.misTaken}));return false}
// robot đang chạy mà tua nhanh thì sẽ tới đúng trạng thái
function scnCan(r,need){if(!r||!r.connected||r.suspended||offFloor(r)||robotOpenInc(r)||!isDel(r))return false;const tr=trip(r.tripId),pk=tr.stops.find(s=>s.kind==='pickup');
  if(need==='pickup')return false;if(need==='loaded')return tr.stops.slice(tr.idx).some(s=>s.kind==='drop');
  if(need==='await'||need==='later'){const drops=tr.stops.slice(tr.idx).filter(s=>s.kind==='drop');return need==='later'?drops.length>=2:drops.length>=1}return true}
const idleOk=x=>x.connected&&!offFloor(x)&&x.state==='idle'&&!x.suspended&&x.battery>=S.config.lowBat&&!robotOpenInc(x);
function demoTrip(needSpare){ // chuyến mẫu 3 điểm giao cho một robot rảnh
  const r=S.robots.filter(x=>idleOk(x)&&slotsOf(x)>=3&&(!needSpare||S.robots.some(y=>y!==x&&y.type===x.type&&y.floor===x.floor&&idleOk(y)))).sort((a,b)=>(a.type==='MED_CART'?0:1)-(b.type==='MED_CART'?0:1))[0];if(!r)return null;
  const type=Object.keys(MTYPE).find(k=>MTYPE[k].mode==='BATCH'&&MTYPE[k].enabled&&MTYPE[k].robot===r.type&&pickupOf(k,r.floor)&&k!=='SPECIMEN_TRANSPORT');if(!type)return null;
  const its=S.items.filter(i=>i.type===type),ds=S.locs.filter(l=>l.floor===r.floor&&l.kind==='DEPT');if(!its.length||ds.length<3)return null;
  const keep=!!S.plan,ids=[];[0,2,4].forEach((k,n)=>{const l=ds[k%ds.length],it=its[n%its.length];ids.push(...createReq({dest:l.code,item:it.code,qty:Math.max(1,Math.floor(it.cap/2)),pri:'NORMAL',deadline:'',note:'Chuyến mẫu để giả lập'},{imp:'DEMO'}).map(t=>t.id))});
  draftPlan('Chuyến mẫu để giả lập');ids.forEach(id=>moveTask(id,r.id));S.plan.trips=S.plan.trips.filter(t=>t.robotId===r.id&&t.taskIds.some(id=>ids.includes(id)));if(!S.plan.trips.length){S.plan=null;return null}
  const rid=r.id;release();S.plan=null;if(keep&&S.tasks.some(isPend))draftPlan('Lập lại sau khi tạo chuyến mẫu');
  emit('info',`Tạo chuyến mẫu cho ${rid} (3 điểm giao) để giả lập tình huống`);return robot(rid)}
function ffTo(r,need,max){for(let k=0;k<(max||2500);k++){if(scnOk(r,need))return true;tick(1)}return scnOk(r,need)}
function scnPick(need,k){const ex=k==='B1'?(r=>!!spare(r)):()=>true;const sel=robot(S.sim.robot);if(scnOk(sel,need)&&(S.sim.robot||ex(sel)))return sel;const ok=S.robots.find(r=>scnOk(r,need)&&ex(r));if(ok)return ok;if(need==='idle'||need==='none')return null;
  const run=scnCan(sel,need)?sel:S.robots.find(r=>scnCan(r,need)&&ex(r));if(run&&ffTo(run,need))return run;const d=demoTrip(k==='B1');if(d&&ffTo(d,need))return d;return null}
function brokerDown(){S.robots.forEach(r=>{if(r.connected){r.connected=false;r.incRaised=true;r.wasBroker=true}});raiseAlert(null,'BROKER_DOWN',{prop:'BROKER_UP',why:'mọi robot cùng mất kết nối một lúc, không nhận được heartbeat nào'})}
function scnRun(){const [k,,label,need]=scnOf(S.sim.scn);const n0=S.incidents.length;let r=null;
  if(S.freeze){S.freeze=false;S.freezeAuto=false} // giả lập cần đồng hồ chạy
  if(need!=='none'){r=scnPick(need,k);if(!r){toast(need==='idle'?'Không có robot rảnh ở trạm để giả lập':'Không tạo được robot ở trạng thái cần thiết (cần một robot rảnh có ít nhất 3 ngăn)','crit');return}S.sim.robot=r.id}
  switch(k){
   case 'A1':{const a=r.await;a.cells.forEach(c=>{if(!c.done)c.at=null});r.stopLeft=0.5;tick(1);break}
   case 'A2':{const a=r.await;a.cells.forEach(c=>{if(!c.done){c.at=S.simT;c.btn=false}});tick(1);toast(`${r.id}: khoa lấy hàng nhưng quên bấm nút, robot tự đi sau ${DEPART_X} giây (A2)`);break}
   case 'A3':A.simBtn({id:r.id});break;
   case 'A4':A.simWrong({id:r.id});break;
   case 'A5':{const tr=trip(r.tripId),st=tr.stops[tr.idx];if(r.state==='stopped')r.short={ids:[st.taskIds[st.taskIds.length-1]]};else r.shortNext=true;for(let q=0;q<400&&!(r.short&&r.short.alertId);q++)tick(1);break}
   case 'B1':{if(!spare(r))toast('Hiện không có robot cùng loại rảnh: kết quả sẽ giống B1 không có robot thay thế','crit');A.simFault({id:r.id});break}
   case 'B1N':{S.sim.noSpare=true;A.simFault({id:r.id});S.sim.noSpare=false;break}
   case 'B2':case 'BI':A.simFault({id:r.id});break;
   case 'B3OK':raiseIncident(r,'OBSTACLE',{self:'ok'});break;case 'B3F':raiseIncident(r,'OBSTACLE',{self:'fail'});break;
   case 'B3C':raiseIncident(r,'CONGESTION',{self:'ok'});break;case 'B3W':raiseIncident(r,'WRONG_WAY',{self:'ok'});break;
   case 'B4':r.state='fault';r.wp=[];r.speedNow=0;raiseIncident(r,'NO_ROUTE');break;
   case 'B5':case 'B5I':A.simDisc({id:r.id});for(let q=0;q<=S.config.timeout+1;q++)tick(1);break;
   case 'B6':A.simLow({id:r.id});break;case 'B6C':A.simLowCrit({id:r.id});break;
   case 'B7':{const o=S.robots.find(x=>x!==r&&x.floor===r.floor&&x.connected&&['moving','returning'].includes(x.state));const i=raiseIncident(r,'MEET',{self:'ok'});tl(i,o?`Gặp ${o.id} trên cùng đoạn hành lang. Chưa có luật nhường đường (tài liệu gác từ 31/10); prototype cho robot đến sau dừng chờ rồi đi tiếp`:'Gặp một robot khác trên cùng đoạn hành lang. Chưa có luật nhường đường; prototype cho robot đến sau dừng chờ');break}
   case 'E1':{const s=S.schedules[0];raiseAlert(null,'SCHEDULE_LATE',{prop:'NOTIFY',why:`lịch ${s?s.id:''} tới giờ nhưng robot đúng loại đều bận quá ${S.config.schedWait} phút`});break}
   case 'E3':S.aiDown=true;aiDownIncident();toast('AI Scheduler không phản hồi: lần lập kế hoạch sau dùng thuật toán dự phòng');break;
   case 'E4':brokerDown();break}
  const i=S.incidents.length>n0?S.incidents[S.incidents.length-1]:null;if(i)S.selInc=i.id;log('Giả lập tình huống',`${label}${r?' · '+r.id:''}`);render()}
function simPanel(){const s=S.sim;if(!SCN.some(x=>x[0]===s.scn))s.scn='B2';const [k,,label,need]=scnOf(s.scn);
  const lab=r=>{const c=cargoOf(r);const st={moving:'đang đi',stopped:'đang dừng',returning:'về trạm',idle:'rảnh',charging:'đang sạc',maintenance:'bảo trì',fault:'lỗi',suspended:'tạm ngưng'}[r.state]||r.state;return `${r.id} · ${r.floor} · ${st}${r.connected?'':' · mất kết nối'}${c.tr?` · ${c.tr.id} ${{onboard:'hàng đã lên robot',pickup:'hàng còn ở điểm lấy',route:'chuyến định kỳ',none:'không còn điểm giao'}[c.cargo]}`:''}`};
  const ok=need==='none'?[]:S.robots.filter(r=>scnOk(r,need)),can2=need==='none'||need==='idle'?[]:S.robots.filter(r=>!scnOk(r,need)&&scnCan(r,need));
  return `<div class="card" style="margin-top:14px"><h2>Giả lập tình huống (chỉ có trong prototype)</h2>
   <p class="muted" style="font-size:12.5px;margin:0 0 8px">Chọn tình huống rồi bấm Tạo. Hệ thống tự chọn robot đang ở đúng trạng thái; nếu chưa có thì <b>tua nhanh</b> một robot đang chạy, hoặc <b>tạo một chuyến mẫu</b> 3 điểm giao cho robot rảnh rồi tua tới đúng thời điểm. Ngoài ra A1 còn tự xảy ra khi bật “Có khoa không lấy hàng”, A2 tự xảy ra với khoảng 1/5 ngăn.</p>
   <div class="actions" style="align-items:flex-end;flex-wrap:wrap;gap:10px">
   <label class="f" style="min-width:300px">Tình huống<select id="sim-scn" data-chg="simSel">${Object.entries(SCN_G).map(([g,gn])=>`<optgroup label="${gn}">${SCN.filter(x=>x[1]===g).map(x=>`<option value="${x[0]}" ${x[0]===s.scn?'selected':''}>${esc(x[2])}</option>`).join('')}</optgroup>`).join('')}</select></label>
   ${need==='none'?'':`<label class="f" style="min-width:300px">Robot<select id="sim-robot" data-chg="simSel"><option value="">Tự chọn${need==='idle'?'':' (hoặc tạo chuyến mẫu)'}</option>${ok.map(r=>`<option value="${r.id}" ${r.id===s.robot?'selected':''}>${esc(lab(r))}</option>`).join('')}${can2.length?`<optgroup label="Tua nhanh tới đúng thời điểm">${can2.map(r=>`<option value="${r.id}" ${r.id===s.robot?'selected':''}>${esc(lab(r))}</option>`).join('')}</optgroup>`:''}</select></label>`}
   <button class="btn pri" data-act="scnGo">Tạo tình huống</button></div>
   <p class="muted" style="font-size:12.5px;margin:8px 0 0">Cần: ${NEED[need]}. ${need==='none'?'':ok.length?`Có ${ok.length} robot đang ở đúng trạng thái.`:need==='idle'?'Hiện không có robot rảnh.':can2.length?`Chưa có robot ở đúng thời điểm; sẽ tua nhanh ${can2[0].id}.`:'Chưa có robot nào đang chạy; sẽ tạo chuyến mẫu cho một robot rảnh.'}</p></div>`}

/* ---- Tải, ngăn chứa hàng, cảm biến, trạm sạc: hàm dùng chung ---- */
function loadKg(r){ // khối lượng hàng đang nằm trong các ngăn (đọc từ cảm biến của robot)
  const tr=trip(r.tripId);if(!tr||(tr.kind!=='DELIVERY'&&tr.kind!=='REASSIGN'))return 0;const pk=tr.stops.find(s=>s.kind==='pickup');if(!pk||!pk.done)return 0;
  const a=r.await&&r.state==='stopped'?r.await:null;
  return pk.taskIds.reduce((s,id)=>{const t=task(id);if(!t)return s;const c=a&&a.cells.find(x=>x.taskId===id);if(c)return s+c.kg;
    if(t.status==='completed'||t.status==='cancelled'||t.misTaken)return s;if(t.status==='failed')return s+(t.onboard?tKg(t):0);return s+tKg(t)},0)}
function loadKpi(r){const T=RTYPE[r.type],tr=trip(r.tripId),pk=tr&&(tr.kind==='DELIVERY'||tr.kind==='REASSIGN')?tr.stops.find(s=>s.kind==='pickup'):null,a=r.await&&r.state==='stopped'?r.await:null;
  const n=!(pk&&pk.done)?0:pk.taskIds.filter(id=>{const t=task(id);if(!t)return false;const c=a&&a.cells.find(x=>x.taskId===id);if(c)return !c.done;if(t.status==='completed'||t.status==='cancelled'||t.misTaken)return false;if(t.status==='failed')return !!t.onboard;return true}).length;
  return `<div class="kpi"><span>Ngăn đang có hàng (cảm biến)</span><b>${T.slots?`${n} / ${r.slots}`:'—'}</b><span class="sb">${T.slots?`${r.slots} ngăn × tối đa ${T.slotKg} kg`:r.type==='WASTE_CART'?'thùng rác kín':'bình nước'}</span></div>`}
const CONF_WHY={MEDICINE_DELIVERY:'Thuốc theo y lệnh, khoa thường có điều dưỡng ở quầy',SUPPLY_DELIVERY:'Vật tư không gấp, khoa có thể đang bận nên cho lâu hơn',SPECIMEN_TRANSPORT:'Mẫu để lâu bị hỏng nên chờ ngắn nhất'};
function confCell(m){return m.mode==='BATCH'?`Cảm biến ngăn tự xác nhận · chờ tối đa <b>${mmss(m.confirmTimeout)}</b><div class="muted" style="font-size:12px">quá giờ còn hàng → báo Operator (A1)</div>`:'Không áp dụng (robot chỉ đi qua điểm)'}
function etaStop(r,tr,idx){ // dự kiến robot tới điểm dừng idx của chuyến
  let t=S.simT+(r.state==='stopped'?0:remLen(r)/spd(r));
  for(let i=tr.idx;i<idx;i++)t+=(i===tr.idx&&r.state==='stopped'?(r.stopLeft||0):STOP())+tt(r.type,r.floor,tr.stops[i].loc,tr.stops[i+1].loc);
  return t}
// các ô ngăn đang mở tại khoa: cảm biến báo còn hàng hay đã trống
function cellsMini(a){return `<div class="slotrow">${a.cells.map(c=>{const t=task(c.taskId);return `<div class="sl ${c.done?'ok':''}" title="${esc(t?t.id+' · '+(tItem(t)||t.note||''):'')}"><span>Ngăn ${c.slot}</span><b>${c.done?'Trống':'Còn hàng'}</b><em>${esc(t?t.id:'')}</em></div>`}).join('')}</div>`}
// thẻ ngăn chứa hàng ở màn chi tiết robot
function slotsCard(r){const T=RTYPE[r.type];if(!T.slots)return '';const tr=trip(r.tripId);
  const pk=tr&&(tr.kind==='DELIVERY'||tr.kind==='REASSIGN')?tr.stops.find(s=>s.kind==='pickup'):null,ids=pk?pk.taskIds:[],loaded=!!(pk&&pk.done),a=r.await&&r.state==='stopped'?r.await:null;
  const rows=Array.from({length:r.slots},(_,k)=>{const t=ids.map(task).find(x=>x&&x.slot===k+1);
    if(!t)return `<tr><td class="num">${k+1}</td><td colspan="5" class="muted">Trống</td></tr>`;
    const c=a&&a.cells.find(x=>x.taskId===t.id);
    const has=!loaded?null:c?!c.done:t.status==='completed'?false:t.status==='failed'?!!t.onboard:true;
    const st=c?(c.done?'<span class="chip ok">Đã lấy, ngăn trống</span>':'<span class="chip warn">Ngăn mở, chờ khoa lấy</span>'):!loaded?'<span class="chip">Chưa nạp hàng</span>':tsChip(t);
    return `<tr><td class="num">${k+1}</td><td class="mono nw">${t.id}</td><td>${esc(tItem(t)||t.note||'')}</td><td>${esc(locName(t.dest))}</td><td class="nw">${has==null?'—':has?'Còn hàng':'Trống'}</td><td>${st}</td></tr>`}).join('');
  return `<div class="card tbl-wrap"><div class="trip-h" style="margin-bottom:8px"><h2 style="margin:0">Ngăn chứa hàng</h2>${a?`<span class="chip warn">Chờ khoa lấy hàng · còn ${mmss(r.stopLeft)}</span>`:''}</div>
   <table><thead><tr><th>Ngăn</th><th>Đơn</th><th>Mặt hàng</th><th>Giao tới</th><th>Cảm biến</th><th>Trạng thái</th></tr></thead><tbody>${rows}</tbody></table>
   <p class="muted" style="font-size:12.5px;margin:8px 0 0">Mỗi ngăn ${esc(T.slotDim||'')}, tối đa ${T.slotKg} kg, chứa một mặt hàng của một khoa. Cảm biến ngăn chỉ báo ngăn còn hàng hay đã trống. Khoa phải lấy hết hàng, cảm biến báo ngăn trống thì robot gửi <span class="mono">COMPARTMENT_EMPTY</span> và đơn mới được ghi Hoàn thành. Có người bấm nút “Đã lấy hàng” thì robot đi ngay; quên bấm thì robot tự đi sau 15 giây (A2). Hết thời gian chờ mà ngăn còn hàng thì báo Operator (A1).</p></div>`}

/* ---- SC-18 Trạm sạc ---- */
function pgStations(){
  const all=S.locs.filter(isStation),L=all.filter(l=>l.floor===S.floor),tot=all.reduce((a,l)=>a+stPorts(l),0),charging=S.robots.filter(r=>r.state==='charging'),
    wait=S.robots.filter(r=>r.chgWait&&r.state==='idle'),full=all.filter(l=>stFree(l)<=0).length;
  const etaTo90=r=>Math.max(0,(90-r.battery)/0.05);
  return head('sc18','Mỗi trạm sạc có số cổng cố định. Hệ thống ghi robot nào đang sạc ở trạm nào. Trạm nhà đầy thì robot sang trạm khác còn cổng trống cùng tầng; hết cổng thì chờ. Robot sạc tới 90% rồi nhận việc lại.',S.role==='admin'?'<button class="btn" data-act="nav" data-r="sc04">Sửa số cổng sạc</button>':'')+
  `<div class="kpis">${kpi('Cổng sạc đang dùng',`${charging.length} / ${tot}`,`${all.length} trạm trên ${S.floors.length} tầng`)}${kpi('Trạm đã đầy',full,full?'robot sau phải đi trạm khác':'còn cổng ở mọi trạm',{color:full?'var(--warn)':null})}${kpi('Robot chờ cổng sạc',wait.length,wait.length?wait.map(r=>r.id).join(', '):'không có')}${kpi('Pin thấp (dưới '+S.config.lowBat+'%)',S.robots.filter(r=>r.battery<S.config.lowBat).length,'không nhận chuyến mới')}</div>`+floorTabs()+
  `<div class="grid g2">${L.map(l=>{const g=chargingAt(l.code),p=stPorts(l),fr=stFree(l),homeOf=S.robots.filter(r=>r.home===l.code&&r.state!=='charging');
    const toward=S.robots.filter(r=>r.goCharge&&r.state==='returning'&&r.target===l.code);
    return `<div class="stn"><div class="trip-h"><div><b>${esc(l.name)}</b> <span class="mono muted">${l.code}</span><div class="muted" style="font-size:12px">${esc(LKIND[l.kind])}${l.kind==='CLEAN_STATION'?' · chỉ robot lau hành lang':' · xe thuốc, vật tư, gom rác'}</div></div><span class="chip ${fr<=0?'warn':g.length?'acc':'ok'}">${fr<=0?'Đầy':g.length?'Đang dùng':'Trống'}</span></div>
     <div class="ports">${Array.from({length:p},(_,k)=>`<i class="${k<g.length?'f':''}"></i>`).join('')}<span class="muted num" style="margin-left:6px;font-size:12.5px">${g.length}/${p} cổng đang sạc</span></div>
     ${g.map(r=>`<div class="actions" style="justify-content:space-between"><span><a href="#" data-act="robot" data-id="${r.id}"><b>${r.id}</b></a> <span class="muted">${esc(RTYPE[r.type].name)}${r.home!==l.code?' · trạm nhà: '+esc(locName(r.home)):''}</span></span><span style="display:flex;gap:8px;align-items:center"><span style="width:70px">${batBar(r.battery)}</span><span class="num muted" style="font-size:12.5px">${Math.round(r.battery)}% · đủ 90% sau ${durS(etaTo90(r))}</span></span></div>`).join('')||'<div class="muted" style="font-size:12.5px">Không có robot nào đang sạc ở đây.</div>'}
     ${toward.length?`<div class="muted" style="font-size:12.5px">Đang tới: ${toward.map(r=>r.id).join(', ')}</div>`:''}
     <div class="muted" style="font-size:12px">Robot lấy trạm này làm nhà: ${homeOf.length?homeOf.map(r=>`${r.id} (${({moving:'đang chạy',stopped:'đang dừng',returning:'về trạm',idle:'ở trạm',fault:'lỗi',maintenance:'bảo trì',suspended:'tạm ngưng',waiting:'chờ kết nối'}[r.state]||r.state)})`).join(', '):'không có / đang sạc tại chỗ'}</div></div>`}).join('')||'<div class="empty">Tầng này chưa có trạm sạc. Administrator thêm ở màn Vị trí & điểm dừng.</div>'}</div>
  <div class="card tbl-wrap"><h2>Robot và trạm sạc</h2><table><thead><tr><th>Robot</th><th>Tầng</th><th>Trạm nhà</th><th>Đang sạc tại</th><th>Pin</th><th>Trạng thái</th></tr></thead><tbody>
   ${S.robots.map(r=>{const at=r.state==='charging'&&r.station?`<b>${esc(locName(r.station))}</b>${r.station!==r.home?' <span class="chip warn plain">trạm khác</span>':''}`:r.goCharge&&r.state==='returning'&&r.target?`<span class="muted">đang tới ${esc(locName(r.target))}</span>`:r.chgWait&&r.state==='idle'?'<span class="chip warn plain">chờ cổng sạc</span>':'<span class="muted">—</span>';
     return `<tr class="click" data-act="robot" data-id="${r.id}"><td><b class="nw">${r.id}</b><div class="muted" style="font-size:12px">${esc(RTYPE[r.type].name)}</div></td><td>${r.floor}</td><td>${esc(locName(r.home))}</td><td>${at}</td><td style="width:100px">${batBar(r.battery)}<div class="muted num" style="font-size:12px">${Math.round(r.battery)}%</div></td><td>${rsChip(r)}</td></tr>`}).join('')}</tbody></table></div>
  <div class="note">Giả định: sạc 3% mỗi phút, từ ${S.config.lowBat}% lên 90% mất khoảng ${Math.round((90-S.config.lowBat)/3)} phút. Robot dưới ${S.config.lowBat}% không nhận chuyến và tự về sạc. Số cổng sạc do Administrator đặt ở màn Vị trí & điểm dừng.</div>`;
}

/* ---- Giả định theo loại robot và loại công việc ---- */
function assumptionCard(){
  const bt=Object.entries(MTYPE),drain=0.012*60,chg=0.05*60,runMin=Math.round(100/drain),chgMin=Math.round((90-S.config.lowBat)/chg);
  const ex=S.items.find(i=>i.code==='TH-NACL')||S.items[0],exQ=ex?ex.cap*2+Math.max(1,Math.floor(ex.cap/2)):0,exP=ex?splitQty(exQ,ex.cap):[];
  const rows=Object.entries(RTYPE).map(([k,v])=>{const u=v.payloadUnit||'kg',full=v.slots?v.slots*v.slotKg:null,okp=full==null||full<=v.payload;
    return `<tr><td>${rtChip(k)}<div class="muted" style="font-size:12px">${esc(v.name)}</div></td><td style="font-size:12.5px">${bt.filter(([x,m])=>m.robot===k).map(([x,m])=>esc(m.name)).join('<br>')||'—'}</td>
     <td class="num">${v.slots?`<b>${v.slots}</b> ngăn<div class="muted" style="font-size:12px">${esc(v.slotDim||'')}${v.slotL?' · '+v.slotL+' L':''}</div>`:'không có ngăn'}</td>
     <td class="num">${v.slots?`≤ ${v.slotKg} kg`:'—'}</td>
     <td class="num"><b>${v.payload}</b> ${u}<div class="muted" style="font-size:12px">${full!=null?`${v.slots} × ${v.slotKg} = ${full} kg <span class="chip ${okp?'ok':'crit'} plain">${okp?'trong tải':'vượt tải'}</span>`:(k==='WASTE_CART'?'1 thùng kín':'1 bình nước')}</div></td>
     <td class="num">${v.speed} m/s</td><td style="font-size:12.5px">${esc(LKIND[v.homeKind])}</td></tr>`}).join('');
  const jrows=bt.map(([k,m])=>`<tr><td><b>${esc(m.name)}</b><div class="muted" style="font-size:12px">${m.mode==='BATCH'?'Nhập theo lô':'Theo lịch định kỳ'}</div></td><td>${rtChip(m.robot)}</td><td class="num">${m.mode==='BATCH'?S.items.filter(i=>i.type===k).length+' mặt hàng':'—'}</td><td style="font-size:12.5px">${confCell(m)}</td><td class="muted" style="font-size:12.5px">${m.mode==='BATCH'?esc(CONF_WHY[k]||''):'Không có người nhận'}</td></tr>`).join('');
  return `<div class="card tbl-wrap"><h2>Giả định theo loại robot và loại công việc</h2><p class="muted" style="font-size:12.5px;margin:-4px 0 10px">Số liệu giả định của prototype, cần nhóm và bệnh viện xác nhận. Trong Webots, mỗi ngăn gắn một cảm biến báo ngăn trống.</p>
   <table><thead><tr><th>Loại robot</th><th>Công việc</th><th>Ngăn chứa</th><th>Tải mỗi ngăn</th><th>Tải trọng tối đa</th><th>Tốc độ</th><th>Nhà / trạm sạc</th></tr></thead><tbody>${rows}</tbody></table>
   <table style="margin-top:14px"><thead><tr><th>Loại công việc</th><th>Robot</th><th>Danh mục</th><th>Xác nhận giao hàng</th><th>Vì sao thời gian chờ như vậy</th></tr></thead><tbody>${jrows}</tbody></table>
   <ul class="plain" style="margin:12px 0 0;font-size:12.5px;line-height:1.55">
    <li><b>File bệnh viện là tổng nhu cầu:</b> mỗi dòng ghi khoa, mặt hàng, số lượng. Hệ thống tự chia dòng thành ⌈số lượng / tối đa mỗi ngăn⌉ đơn, ngăn đầy trước, ngăn cuối chứa phần lẻ.${ex?` Ví dụ ${esc(ex.name)}: ${exQ} ${esc(ex.unit)}, tối đa ${ex.cap} ${esc(ex.unit)}/ngăn → ${exP.length} đơn ${exP.join(' + ')}.`:''}</li>
    <li><b>Một ngăn = một đơn = một mặt hàng của một khoa.</b> Không trộn hàng hay trộn khoa trong một ngăn, để mỗi ngăn trống ứng đúng một đơn đã giao và khoa không lấy nhầm. Sức chứa tối đa mỗi ngăn của từng mặt hàng lấy theo thể tích hoặc khối lượng, cái nào chạm trước, và luôn có tối đa × khối lượng một đơn vị ≤ tải mỗi ngăn. Số ngăn × tải mỗi ngăn ≤ tải trọng, nên lúc lập kế hoạch chỉ cần đếm ngăn (BR-11).</li>
    <li><b>Robot tự xác nhận giao hàng bằng cảm biến:</b> tới khoa, robot mở các ngăn của khoa đó. Nhân viên khoa lấy hàng ra; ngăn phải được lấy hết hàng, cảm biến báo ngăn trống thì robot gửi <span class="mono">COMPARTMENT_EMPTY</span> và đơn mới thành Hoàn thành. Lấy chưa hết thì ngăn vẫn tính là còn hàng. Robot có thêm nút “Đã lấy hàng”: bấm thì robot đi ngay, quên bấm thì robot tự đi sau 15 giây khi ngăn đã trống (A2), bấm khi ngăn còn hàng thì robot không đi và báo tại chỗ (A3).</li>
    <li><b>Hết thời gian chờ:</b> mỗi loại việc có thời gian chờ riêng (bảng trên). Hết giờ mà ngăn vẫn còn hàng, hệ thống báo Operator chọn chờ thêm hoặc cho đi tiếp (không phản hồi 2 phút thì robot tự đi). Đơn còn hàng ghi <b>DELIVERY_FAILED</b>, robot giao nốt rồi mang hàng về điểm lấy; Operator chọn giao lại hoặc huỷ (A1).</li>
    <li><b>Pin:</b> hao ${drain.toFixed(2).replace('.',',')}% mỗi phút khi chạy (khoảng ${runMin} phút từ 100%), sạc ${chg}% mỗi phút (từ ${S.config.lowBat}% lên 90% mất khoảng ${chgMin} phút). Dưới ${S.config.lowBat}% không nhận chuyến và tự về sạc.</li>
    <li><b>Trạm sạc:</b> mỗi trạm có số cổng cố định. Trạm nhà đầy thì sang trạm khác cùng tầng, hết cổng thì chờ. Robot lau hành lang chỉ dùng trạm CLEAN.</li>
    <li><b>Điểm lấy hàng:</b> robot dừng ${S.config.stopProd} giây để nạp hàng vào các ngăn. Nhiều ngăn giao cùng một khoa thì robot dừng một lần. Giờ giao tính từ lúc robot tới khoa.</li></ul></div>`}

/* ---- SC-20 Tổng quan: chỉ những gì Supervisor cần nhìn một lần để biết hôm nay có ổn không ---- */
function fleetState(list){const c={work:0,charge:0,idle:0,maint:0,fault:0,susp:0};(list||S.robots).forEach(r=>{const s=r.connected?r.state:'offline';
  if(s==='moving'||s==='stopped'||s==='returning')c.work++;else if(s==='charging')c.charge++;else if(s==='idle'||s==='waiting')c.idle++;else if(s==='maintenance')c.maint++;else if(s==='fault'||s==='offline')c.fault++;else if(s==='suspended')c.susp++});return c}
const mkCls=(v,goal)=>v==null?'':v>=goal?'':v>=goal-.15?'warn':'crit';
const durF=s=>{s=Math.round(s);if(s<60)return s+' giây';const m=Math.floor(s/60),r=s%60;return m+' phút'+(r?' '+r+' giây':'')};
const JOB={DELIVERY:'Giao hàng',REASSIGN:'Giao hàng',WASTE:'Gom rác',CLEAN:'Lau hành lang'};
function robotJob(r){const tr=r.tripId?trip(r.tripId):null;
  if(tr&&tr.status==='active'){const st=tr.stops[tr.idx];return st?`${JOB[tr.kind]||'Chuyến'} · ${r.await?'chờ khoa lấy hàng tại':r.state==='stopped'?'dừng tại':'tới'} <b>${esc(locName(st.loc))}</b>`:JOB[tr.kind]||'—'}
  if(!r.connected)return '<span class="muted">Mất kết nối</span>';
  const m={returning:'Về trạm',charging:'Đang sạc',maintenance:'Bảo trì',suspended:'Tạm ngưng',fault:'Báo lỗi'}[r.state];return m?`<span class="muted">${m}</span>`:'<span class="muted">Chờ lệnh</span>'}
function pgDash(){
  const T=todayStats(),open=S.incidents.filter(i=>i.status==='open');
  const al=[];
  open.forEach(i=>al.push(['crit',`<span><b>${i.id}</b> · ${INC[i.type]}${i.robotId&&i.robotId!=='—'?` · ${esc(rname(i.robotId))}`:''} <span class="muted">· mở ${durS(S.simT-i.time)}</span></span><button class="btn sm" data-act="selIncGo" data-id="${i.id}">Xem sự cố</button>`]));
  if(T.overdue.length)al.push(['warn',`<span><b>${T.overdue.length} nhiệm vụ quá hạn</b> <span class="muted">· ${T.overdue.slice(0,3).map(t=>t.id).join(', ')}${T.overdue.length>3?'…':''}</span></span><button class="btn sm" data-act="nav" data-r="sc12">Xem hàng đợi</button>`]);
  const lowB=S.robots.filter(r=>r.battery<S.config.lowBat);if(lowB.length)al.push(['warn',`<span><b>${lowB.length} robot pin dưới ${S.config.lowBat}%</b> <span class="muted">· ${lowB.map(r=>r.id).join(', ')}</span></span><button class="btn sm" data-act="nav" data-r="sc13">Xem bản đồ</button>`]);
  const kinds=MORDER.filter(k=>T.byHour.some(r=>r.v[k]>0));if(!kinds.length)kinds.push('MEDICINE_DELIVERY');
  const hourCard=chartCard('Nhiệm vụ hoàn thành theo giờ',`Số nhiệm vụ đóng lại trong từng khung giờ, tách theo loại. Tính từ 06:00, bây giờ là ${hhmm(S.simT)}.`,
    colChart({cats:T.byHour.map(r=>({l:r.h+'h',full:`${String(r.h).padStart(2,'0')}:00 – ${String(r.h+1).padStart(2,'0')}:00`,v:kinds.map(k=>r.v[k]),now:r.h===T.nowH,future:r.h>T.nowH})),series:kinds.map(k=>({name:MTYPE[k].name,color:MTYPE[k].color})),stacked:true,aria:'Nhiệm vụ hoàn thành theo giờ'}),
    chLegend(kinds.map(k=>({name:MTYPE[k].name,color:MTYPE[k].color}))));
  const fs=fleetState();
  const robotCard=`<section class="ch-card"><div class="ch-head"><div><h2>Đội robot</h2><p>${fs.work} đang làm việc · ${fs.idle} sẵn sàng · ${fs.charge} đang sạc${fs.maint+fs.fault+fs.susp?` · ${fs.maint+fs.fault+fs.susp} cần chú ý`:''}. Bấm một dòng để xem chi tiết.</p></div><button class="btn sm" data-act="nav" data-r="sc23">Hiệu suất robot</button></div>
   <div class="tbl-wrap"><table><thead><tr><th>Robot</th><th>Trạng thái</th><th>Pin</th><th>Đang làm</th></tr></thead><tbody>
   ${S.robots.map(r=>`<tr class="click" data-act="robot" data-id="${r.id}"><td><b class="nw">${r.id}</b><div class="muted" style="font-size:12px">${RTYPE[r.type].name} · ${r.floor}</div></td><td>${rsChip(r)}</td><td style="width:96px">${batBar(r.battery)}<div class="muted num" style="font-size:12px">${Math.round(r.battery)}%</div></td><td>${robotJob(r)}</td></tr>`).join('')||'<tr><td colspan="4" class="muted">Chưa có robot.</td></tr>'}</tbody></table></div></section>`;
  return head('sc20','Tình hình trong ngày của đội robot. Cùng nguồn số liệu với Hàng chờ, Cảnh báo & sự cố và Hiệu suất robot.',`<span class="chip plain">Cập nhật ${hhmmss(S.simT)}</span>`)+
  (al.length?`<div class="alerts">${al.map(a=>`<div class="alert-row ${a[0]}">${a[1]}</div>`).join('')}</div>`:`<div class="note" style="border-color:var(--ok);background:var(--ok-soft)">✓ Không có cảnh báo: không sự cố mở, không nhiệm vụ quá hạn, pin các robot đều trên ngưỡng.</div>`)+
  `<div class="kpis">
    ${kpi('Hoàn thành',T.done,`trên ${T.total} nhiệm vụ · ${T.failed} thất bại`,{meter:T.total?T.done/T.total*100:0})}
    ${kpi('Đúng hạn',pctS(T.ontime),T.dlN?`${T.dlN-T.lateN}/${T.dlN} đơn có hạn · mục tiêu ${pctS(GOAL.ontime)}`:'chưa có đơn có hạn hoàn thành',{meter:T.ontime==null?null:T.ontime*100,mk:mkCls(T.ontime,GOAL.ontime),goal:GOAL.ontime*100})}
    ${kpi('Đang chạy / chờ',`${T.run.length} / ${T.queue.length}`,T.overdue.length?`${T.overdue.length} quá hạn`:'không có đơn quá hạn',{color:T.overdue.length?'var(--crit)':null})}
    ${kpi('Sự cố đang mở',open.length,`${S.incidents.length} sự cố trong ngày`,{color:open.length?'var(--crit)':null})}
  </div>
  <div class="grid g-dash">${robotCard}${hourCard}</div>`;
}

/* ---- SC-21 Báo cáo hiệu suất: ba nhóm câu hỏi của Supervisor, mỗi nhóm là một phép gộp dữ liệu ---- */
const secH=(n,t,sub)=>`<div class="sec-h"><h2><span class="sec-n">${n}</span>${t}</h2>${sub?`<p>${sub}</p>`:''}</div>`;
function pgReport(){
  const n=S.rng||7,days=rangeDays(n),A=repAgg(days),sampleN=days.filter(d=>d.sample).length;
  const cats=days.map((d,i)=>({l:n>14?d.label.slice(0,2):d.label,full:`${d.dow} ${d.label}${d.sample?' · dữ liệu mẫu':' · hôm nay'}`,now:i===days.length-1}));
  const sv=d=>d.sim?1-d.ai/d.sim:null;
  const distSeries=[{name:'Kế hoạch AI',color:'var(--accent)',area:true},{name:'Theo thứ tự nhập',color:'var(--gray-mark)'}];
  const distChart=n<=14?colChart({cats:cats.map((c,i)=>({...c,v:[days[i].ai,days[i].sim],f:`Tiết kiệm ${pctS(sv(days[i]))}`})),series:distSeries,aria:'Quãng đường mỗi ngày: AI và theo thứ tự nhập'})
    :lineChart({cats:cats.map((c,i)=>({...c,f:`Tiết kiệm ${pctS(sv(days[i]))}`})),series:distSeries.map((se,j)=>({...se,vals:days.map(d=>j?d.sim:d.ai)})),aria:'Quãng đường mỗi ngày: AI và theo thứ tự nhập'});
  /* 1. Điều phối */
  const s1=`<section class="card sec">${secH(1,'Điều phối','AI so với xếp theo thứ tự nhập, mức phải dùng thuật toán dự phòng và phải chỉnh tay.')}
   <div class="rd-grid">${mini('Quãng đường tiết kiệm',pctS(A.save),`${fnum(A.sim-A.ai)} m so với thứ tự nhập`)}${mini('Lô dùng thuật toán dự phòng',pctS(A.fbRate),`${A.fb}/${A.bat} lô`)}${mini('Lô phải chỉnh tay',pctS(A.adjRate),`${A.adjB}/${A.bat} lô`)}${mini('Số lần chỉnh tay',fnum(A.adj),`TB ${fnum(A.adj/Math.max(1,A.bat),1)} lần mỗi lô`)}</div>
   ${chLegend(distSeries.map((se,j)=>({name:se.name,color:se.color,val:fnum(j?A.sim:A.ai)+' m'})))}<div class="ch-plot">${distChart}</div>
   <div class="tbl-wrap scroll-y"><table><thead><tr><th>Ngày</th><th>Nhiệm vụ</th><th>Lô</th><th>Dự phòng</th><th>Chỉnh tay</th><th>Quãng đường AI</th><th>Tiết kiệm</th></tr></thead><tbody>
   ${days.slice().reverse().map(d=>`<tr><td class="nw">${d.dow} ${d.label}${d.sample?'':' <span class="chip acc plain">hôm nay</span>'}</td><td class="num">${d.tasks}</td><td class="num">${d.bat}</td><td class="num">${d.fb?`<b style="color:var(--warn)">${d.fb}</b>`:0}</td><td class="num">${d.adj}</td><td class="num">${d.ai} m</td><td class="num"><b>${pctS(sv(d))}</b></td></tr>`).join('')}</tbody></table></div>
   <p class="ch-foot">Gộp theo ngày. Dự phòng: lô lập bằng thuật toán dự phòng khi AI dispatcher không phản hồi. Chỉnh tay: số lần Operator đổi ưu tiên hoặc chuyển đơn giữa các robot trước khi phát lệnh.</p></section>`;
  /* 2. Giao trễ */
  const causes=LC_ORDER.map(k=>({k,n:A.cause[k]})).sort((a,b)=>b.n-a.n),topC=causes[0].n?causes[0]:null;
  const depts=Object.entries(A.dept).filter(([,x])=>x.late>0).map(([c,x])=>({c,n:x.n,late:x.late,rate:x.n?x.late/x.n:null,top:LC_ORDER.map(k=>[k,x.cause[k]||0]).sort((a,b)=>b[1]-a[1])[0][0]})).sort((a,b)=>b.late-a.late||(b.rate||0)-(a.rate||0)).slice(0,6),topD=depts[0];
  const s2=`<section class="card sec">${secH(2,'Giao trễ: vì đâu, ở khoa nào','Chỉ tính đơn giao có hạn chót đã xong. Mỗi đơn trễ được gán một nguyên nhân chính.')}
   <div class="rd-grid">${mini('Đơn giao trễ',A.late,A.dl?`${pctS(A.late/A.dl)} trong ${fnum(A.dl)} đơn có hạn`:'chưa có đơn có hạn')}${mini('Nguyên nhân chính',topC?LATE_CAUSE[topC.k]:'—',topC?`${topC.n} đơn · ${pctS(topC.n/A.late)} số đơn trễ`:'không có đơn trễ')}${mini('Khoa trễ nhiều nhất',topD?esc(deptLabel(topD.c)):'—',topD?`${topD.late} đơn trễ${topD.rate==null?'':` · ${pctS(topD.rate)} đơn của khoa`}`:'không có đơn trễ')}</div>
   ${A.late?`<div class="grid g2"><div><h3 class="sub-h">Nguyên nhân</h3>${hBars({rows:causes.map(x=>({l:LATE_CAUSE[x.k],sub:LATE_HINT[x.k],tf:'',segs:[{v:x.n,name:'Số đơn trễ',color:'var(--accent)'}],val:String(x.n)})),max:Math.max(1,...causes.map(x=>x.n))})}</div>
    <div><h3 class="sub-h">Khoa nhận có đơn trễ</h3><div class="tbl-wrap"><table><thead><tr><th>Khoa</th><th>Đã giao</th><th>Trễ</th><th>Tỉ lệ</th><th>Nguyên nhân chính</th></tr></thead><tbody>
    ${depts.map(d=>`<tr><td>${esc(deptLabel(d.c))}</td><td class="num">${d.n}</td><td class="num"><b>${d.late}</b></td><td class="num">${pctS(d.rate)}</td><td>${LATE_CAUSE[d.top]}</td></tr>`).join('')}</tbody></table></div></div></div>`:`<div class="empty">Không có đơn giao trễ trong khoảng này.</div>`}
   <p class="ch-foot">Gộp theo khoa nhận và theo nguyên nhân. Nguyên nhân suy ra từ dữ liệu đơn: nằm trong sự cố, từng phải chờ robot rảnh, thời gian chờ phát lệnh dài hơn thời gian giao, hoặc chuyến chạy lâu. Đơn trễ xem chi tiết ở Hàng chờ và Lịch sử nhiệm vụ.</p></section>`;
  /* 3. Xử lý sự cố */
  const I=A.inc,ops=Object.entries(I.byOp).sort((a,b)=>b[1].n-a[1].n),types=Object.entries(I.byType).map(([k,v])=>({k,n:v.n,avg:v.sum/v.n})).sort((a,b)=>b.avg-a.avg);
  const s3=`<section class="card sec">${secH(3,'Xử lý sự cố','Mất bao lâu từ lúc hệ thống phát hiện đến lúc Operator xử lý, và ai xử lý.')}
   <div class="rd-grid">${mini('Sự cố',fnum(A.incN),`${A.incOpen} đang mở · ${I.op} do Operator xử lý`)}${mini('Thời gian xử lý TB',I.avgOp==null?'—':durF(I.avgOp),I.maxOp==null?'chưa có sự cố đã xử lý':`lâu nhất ${durF(I.maxOp)}`)}${mini('Hệ thống tự đóng',I.auto,'robot kết nối lại, không cần Operator')}</div>
   ${I.op?`<div class="grid g2"><div><h3 class="sub-h">Theo Operator</h3><div class="tbl-wrap"><table><thead><tr><th>Operator</th><th>Đã xử lý</th><th>Thời gian TB</th><th>Lâu nhất</th></tr></thead><tbody>
    ${ops.map(([nm,o])=>`<tr><td>${esc(nm)}</td><td class="num">${o.n}</td><td class="num">${durF(o.sum/o.n)}</td><td class="num">${durF(o.max)}</td></tr>`).join('')}</tbody></table></div></div>
    <div><h3 class="sub-h">Thời gian xử lý TB theo loại sự cố</h3>${hBars({rows:types.map(x=>({l:INC[x.k]||x.k,sub:`${x.n} sự cố`,tf:'',segs:[{v:x.avg,name:'Thời gian xử lý TB',color:'var(--accent)',fmt:durF(x.avg)}],val:durF(x.avg)})),max:Math.max(1,...types.map(x=>x.avg))})}</div></div>`:`<div class="empty">Chưa có sự cố nào do Operator xử lý trong khoảng này.</div>`}
   <p class="ch-foot">Gộp theo Operator và theo loại sự cố. Thời gian xử lý = lúc Operator xác nhận trừ lúc hệ thống phát hiện. Sự cố hệ thống tự đóng không tính cho Operator nào.</p></section>`;
  return head('sc21','Hiệu quả điều phối, nguyên nhân giao trễ và thời gian xử lý sự cố. Hôm nay lấy từ số liệu thật của prototype; các ngày trước là dữ liệu mẫu.',`<button class="btn" data-act="tpl2">Xuất báo cáo (.csv)</button>`)+
  `<div class="fbar"><span class="lbl">Khoảng thời gian</span><div class="seg-tabs" role="group" aria-label="Khoảng thời gian">${[7,14,30].map(v=>`<button class="${n===v?'on':''}" data-act="rng" data-v="${v}">${v} ngày</button>`).join('')}</div>${sampleN?`<span class="muted" style="font-size:12.5px">${sampleN} ngày trước hôm nay là dữ liệu mẫu</span>`:''}</div>
  <div class="kpis">
    ${kpi('Tổng nhiệm vụ',fnum(A.tasks),`${fnum(A.deliv)} giao hàng · TB ${fnum(A.tasks/n,1)}/ngày`)}
    ${kpi('Hoàn thành',pctS(A.completion),`mục tiêu ${pctS(GOAL.done)}`,{meter:A.completion==null?null:A.completion*100,mk:mkCls(A.completion,GOAL.done),goal:GOAL.done*100})}
    ${kpi('Giao đúng hạn',pctS(A.ontime),`mục tiêu ${pctS(GOAL.ontime)}`,{meter:A.ontime==null?null:A.ontime*100,mk:mkCls(A.ontime,GOAL.ontime),goal:GOAL.ontime*100})}
    ${kpi('Thời gian giao TB',minS(A.avgMin==null?null:A.avgMin*60),'từ lúc nhập tới lúc giao')}
  </div>${s1}${s2}${s3}`;
}
function pgHist(){
  return head('sc22','Mọi lần phát lệnh: ai phát, lúc nào, nguồn kế hoạch (AI hay dự phòng), có chỉnh tay không, kết quả.')+
  `<div class="card tbl-wrap"><table><thead><tr><th>Lô</th><th>Phát lệnh</th><th>Bởi</th><th>Nhiệm vụ</th><th>Chuyến</th><th>Nguồn</th><th>Chỉnh tay</th><th>Quãng đường</th><th>Kết quả</th></tr></thead><tbody>
  ${S.batches.slice().reverse().map(b=>`<tr class="click" data-act="hist" data-id="${b.id}"><td class="mono">${b.id}</td><td class="num">${hhmm(b.time)}</td><td>${esc(b.by)}</td><td class="num">${b.tasks}</td><td class="num">${b.trips}</td><td>${b.source==='AI'?'<span class="chip acc">AI</span>':'<span class="chip warn">Dự phòng</span>'}</td><td class="num">${b.adjust}</td><td class="num">${b.aiDist} m <span class="muted">/ ${b.simpleDist}</span></td><td>${esc(b.result)}</td></tr>
   ${S.histOpen===b.id?`<tr><td colspan="9" style="background:var(--surface-2)">${S.tasks.filter(t=>t.batchId===b.id).map(t=>`<div class="actions" style="padding:3px 0"><span class="mono">${t.id}</span> ${esc(locName(t.dest))} ${priChip(t.priority)} <span class="muted">${t.robotId||''}</span> ${tsChip(t)}</div>`).join('')||'<span class="muted">Không có chi tiết.</span>'}</td></tr>`:''}`).join('')}
  </tbody></table></div>`;
}

/* ---- Admin ---- */
const PERM={op:['Chỉ thấy và điều phối tầng được gán','Tạo nhiệm vụ (đơn lẻ, import Excel), điều phối và phát lệnh','Theo dõi bản đồ và chuyến, xử lý cảnh báo & sự cố, lịch định kỳ'],sup:['Xem tổng quan, báo cáo vận hành, lịch sử điều phối và nhiệm vụ, hiệu suất robot','Xem bản đồ, chuyến, hàng chờ, cảnh báo, lịch, nhật ký (chỉ xem)'],admin:['Quản lý người dùng, tầng, bản đồ, điểm dừng, robot và loại robot','Cấu hình danh mục hàng, loại nhiệm vụ và luật']};
// Tài khoản: web nội bộ nên không có đăng ký. Administrator tạo tài khoản, hệ thống sinh mật khẩu tạm hiện một lần;
// người dùng bắt buộc đổi mật khẩu ở lần đăng nhập đầu (và sau mỗi lần Administrator đặt lại).
S.pwReqs=[];S.forgot=null;let seqPwReq=1; // yêu cầu đặt lại mật khẩu gửi từ màn Quên mật khẩu
const openReqs=()=>S.pwReqs.filter(r=>r.status==='open'&&S.users.some(u=>u.u===r.u));
const PW_RULES=['Ít nhất 8 ký tự','Có cả chữ và số','Khác mật khẩu đang dùng và khác tên đăng nhập'];
function pwCheck(u,nw,again){if(!nw)return 'Nhập mật khẩu mới';if(nw.length<8)return 'Mật khẩu mới cần ít nhất 8 ký tự';if(!/[A-Za-zÀ-ỹ]/.test(nw)||!/\d/.test(nw))return 'Mật khẩu mới cần có cả chữ và số';
  if(nw===u.pw)return 'Mật khẩu mới phải khác mật khẩu đang dùng';if(nw.toLowerCase()===u.u.toLowerCase())return 'Mật khẩu không được trùng tên đăng nhập';if(nw!==again)return 'Hai lần nhập mật khẩu mới không khớp';return ''}
function tempPw(){const AL='ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';for(;;){let o='';const b=new Uint32Array(10);if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(b);else for(let i=0;i<10;i++)b[i]=Math.floor(Math.random()*4294967296);
  for(let i=0;i<10;i++)o+=AL[b[i]%AL.length];if(/[A-Za-z]/.test(o)&&/\d/.test(o))return o}}
function pwTempModal(d){const u=S.users.find(x=>x.u===d.u);return `<h2>${d.why==='reset'?'Đã đặt lại mật khẩu':'Đã tạo tài khoản'} ${esc(d.u)}</h2>
  <p style="margin:0">Mật khẩu tạm của ${esc(u?u.name:d.u)}, chỉ hiện <b>một lần</b>:</p><div class="pwbox" id="pw-temp">${esc(d.pw)}</div>
  <p class="muted" style="font-size:13px;margin:0">Đưa tên đăng nhập và mật khẩu tạm này cho người dùng. Lần đăng nhập tới, hệ thống bắt họ đặt mật khẩu riêng trước khi vào làm việc. Nếu làm mất, bấm “Đặt lại mật khẩu” để cấp mật khẩu tạm khác.</p>
  <div class="actions" style="justify-content:flex-end"><button class="btn" data-act="pwCopy">Sao chép</button><button class="btn pri" data-act="close">Đã ghi lại</button></div>`}
function pwChangeModal(){return `<h2>Đổi mật khẩu</h2><div class="form" style="grid-template-columns:1fr">
  <label class="f">Mật khẩu hiện tại<input id="pc-old" type="password" autocomplete="current-password"></label>
  <label class="f">Mật khẩu mới<input id="pc-new" type="password" autocomplete="new-password"></label>
  <label class="f">Nhập lại mật khẩu mới<input id="pc-new2" type="password" autocomplete="new-password"></label></div>
  <ul class="pwrules">${PW_RULES.map(x=>`<li>${x}</li>`).join('')}</ul>${mFoot('pwSave','Đổi mật khẩu')}`}
const isLastAdmin=u=>!!u.fixed||(u.role==='admin'&&u.active&&S.users.filter(x=>x.role==='admin'&&x.active).length<=1); // fixed: tài khoản Administrator cố định của hệ thống
const protMsg=u=>u.fixed?'Đây là tài khoản Administrator cố định của hệ thống':'Đây là Administrator hoạt động cuối cùng';
function pgUsers(){
  const q=S.userQ||'all',us=S.users.filter(u=>q==='all'||u.role===q);
  return head('sc02','Hệ thống nội bộ nên không có đăng ký: Administrator tạo tài khoản và cấp mật khẩu tạm, người dùng phải đổi mật khẩu ở lần đăng nhập đầu. Quên mật khẩu thì người dùng gửi yêu cầu từ màn đăng nhập, Administrator đặt lại ở đây. Khoá để tạm dừng đăng nhập, xoá để gỡ hẳn tài khoản; nhật ký cũ vẫn giữ tên người thao tác.',`<button class="btn pri" data-act="modal" data-k="user">Thêm người dùng</button>`)+
  `<div class="kpis">${Object.keys(ROLE).map(k=>{const L=S.users.filter(u=>u.role===k),lk=L.filter(u=>!u.active).length;return kpi(ROLE[k],L.filter(u=>u.active).length,`${L.length} tài khoản${lk?` · ${lk} đã khoá`:''}`)}).join('')}</div>
  ${(()=>{const rq=openReqs();return rq.length?`<div class="card" style="border-color:var(--warn)"><h2>Yêu cầu đặt lại mật khẩu <span class="badge">${rq.length}</span></h2>
   <p class="muted" style="font-size:13px;margin:0 0 8px">Người dùng gửi từ màn “Quên mật khẩu”. Xác minh đúng người (gặp trực tiếp hoặc gọi nội bộ) rồi mới đặt lại; không chắc thì từ chối.</p>
   <div class="tbl-wrap"><table><thead><tr><th>Mã</th><th>Gửi lúc</th><th>Người dùng</th><th>Vai trò</th><th>Ghi chú</th><th></th></tr></thead><tbody>${rq.map(r=>{const u=S.users.find(x=>x.u===r.u);
    return `<tr><td class="mono">${r.id}</td><td class="nw">${hhmm(r.t)}</td><td class="nw">${esc(u.name)} <span class="mono muted">${u.u}</span></td><td class="nw">${ROLE[u.role]}${u.role==='op'&&u.floor?' · '+esc(fname(u.floor)):''}</td><td>${esc(r.note||'—')}</td>
    <td><div class="t-act"><button class="btn sm pri" data-act="userResetAsk" data-u="${u.u}">Đặt lại mật khẩu</button><button class="btn sm" data-act="pwReqReject" data-id="${r.id}">Từ chối</button></div></td></tr>`}).join('')}</tbody></table></div></div>`:''})()}
  <div class="tabs">${[['all','Tất cả']].concat(Object.entries(ROLE)).map(([k,v])=>`<button class="${q===k?'on':''}" data-act="userQ" data-k="${k}">${v} <span class="muted">${k==='all'?S.users.length:S.users.filter(u=>u.role===k).length}</span></button>`).join('')}</div>
  <div class="card tbl-wrap"><table><thead><tr><th>Họ tên</th><th>Tên đăng nhập</th><th>Vai trò</th><th>Tầng</th><th>Trạng thái</th><th>Đăng nhập gần nhất</th><th></th></tr></thead><tbody>
  ${us.map(u=>{const me=S.user&&S.user.u===u.u,why=me?'Không thể thao tác trên tài khoản đang đăng nhập':isLastAdmin(u)?protMsg(u):'';
    return `<tr><td class="nw">${esc(u.name)}${me?' <span class="chip acc plain">bạn</span>':''}${u.fixed?' <span class="chip plain" title="Tài khoản Administrator có sẵn của hệ thống: không xoá, khoá hay đổi vai trò được">cố định</span>':''}</td><td class="mono">${u.u}</td><td><span class="chip plain">${ROLE[u.role]}</span></td><td class="nw">${u.role==='op'?esc(u.floor?fname(u.floor):'Chưa gán'):'<span class="muted">Mọi tầng</span>'}</td><td>${u.active?'<span class="chip ok">Hoạt động</span>':'<span class="chip">Đã khoá</span>'}${u.mustChange?' <span class="chip warn plain" title="Đang dùng mật khẩu tạm, phải đổi ở lần đăng nhập tới">Chờ đổi mật khẩu</span>':''}${S.pwReqs.some(r=>r.u===u.u&&r.status==='open')?' <span class="chip warn plain">Yêu cầu đặt lại</span>':''}</td><td class="muted">${esc(u.last||'—')}</td>
    <td><div class="t-act"><button class="btn sm" data-act="modal" data-k="userEdit" data-u="${u.u}">Sửa</button><button class="btn sm" data-act="userResetAsk" data-u="${u.u}" ${me?'disabled title="Tài khoản của bạn: dùng “Đổi mật khẩu” ở góc trên bên phải"':''}>Đặt lại mật khẩu</button><button class="btn sm" data-act="userToggle" data-u="${u.u}" ${why?`disabled title="${why}"`:''}>${u.active?'Khoá':'Mở khoá'}</button><button class="btn sm danger" data-act="userDelAsk" data-u="${u.u}" ${why?`disabled title="${why}"`:''}>Xoá</button></div></td></tr>`}).join('')||'<tr><td colspan="7" class="muted">Không có tài khoản.</td></tr>'}</tbody></table></div>
  <div class="card"><h2>Quyền theo vai trò</h2><div class="grid g2" style="gap:12px">${Object.keys(ROLE).map(k=>`<div class="mini"><b style="font-size:14px">${ROLE[k]}</b><ul class="plain">${PERM[k].map(p=>`<li>${p}</li>`).join('')}</ul></div>`).join('')}</div>
  <p class="muted" style="font-size:12.5px;margin:10px 0 0">Ba vai trò theo Final Scope. Mỗi Operator gắn một tầng và chỉ thấy tầng đó; Supervisor và Administrator thấy mọi tầng. Supervisor chỉ xem, không có quyền vận hành (BR-30). Hệ thống có đúng một tài khoản Administrator cố định, có sẵn khi cài đặt; các tài khoản Operator và Supervisor do Administrator tạo, không có đăng ký. Không có vai trò cho khoa nhận hàng: robot tự xác nhận giao hàng bằng cảm biến ngăn.</p></div>`;
}
function floorUse(code){return {locs:S.locs.filter(l=>l.floor===code).length,robots:S.robots.filter(r=>r.floor===code).length,open:S.tasks.filter(t=>t.floor===code&&t.status!=='completed'&&t.status!=='failed').length,scheds:S.schedules.filter(s=>s.floor===code).length}}
function pgFloors(){
  return head('sc03','Mỗi tầng có một bản đồ riêng. Thêm tầng, đổi tên, thay hoặc gỡ ảnh nền, xoá tầng không còn dùng. Không cần sửa code (tiêu chí demo 1).',`<button class="btn pri" data-act="modal" data-k="floor">Thêm tầng</button>`)+
  `<div class="grid g2 gwide">${S.floors.map(f=>{const u=floorUse(f.code);return `<div class="card"><div class="trip-h"><div><h2 style="margin:0">${esc(f.name)} <span class="mono muted">${f.code}</span></h2>${f.desc?`<div class="muted" style="font-size:12.5px;margin-top:2px">${esc(f.desc)}</div>`:''}</div>
    <div class="t-act"><button class="btn sm" data-act="modal" data-k="floorEdit" data-f="${f.code}">Đổi tên / sửa</button></div></div>
    <div class="rd-grid" style="margin:12px 0"><div class="mini"><b>${u.locs}</b><span>vị trí</span></div><div class="mini"><b>${u.robots}</b><span>robot</span></div><div class="mini"><b>${u.open}</b><span>nhiệm vụ đang mở</span></div><div class="mini"><b>${u.scheds}</b><span>lịch định kỳ</span></div></div>
    <div class="map-wrap">${mapSVG(f.code,{robots:false})}</div>
    <div class="actions" style="margin-top:10px"><button class="btn sm" data-act="goLocs" data-f="${f.code}">Sửa vị trí →</button>
     <label class="btn sm" for="mapIn-${f.code}">${f.bg?'Thay ảnh nền':'Tải ảnh nền'}</label><input id="mapIn-${f.code}" type="file" accept="image/*" hidden data-floor="${f.code}">
     ${f.bg?`<button class="btn sm" data-act="bgClear" data-f="${f.code}">Gỡ ảnh nền</button>`:''}
     <span style="flex:1"></span><button class="btn sm danger" data-act="floorDelAsk" data-f="${f.code}">Xoá tầng</button></div></div>`}).join('')}</div>
  <div class="note">Mã tầng gắn với mã vị trí và lịch sử nên không đổi được; tên hiển thị thì đổi tự do. Tầng chỉ xoá được khi không còn robot, nhiệm vụ đang mở hay lịch định kỳ.</div>`;
}
function locUse(l){const u=[];S.robots.filter(r=>r.home===l.code).forEach(r=>u.push(`Trạm của ${r.id}`));
  Object.entries(MTYPE).filter(([k,m])=>m.mode==='BATCH').forEach(([k,m])=>{const p=pickupOf(k,l.floor);if(p&&p.code===l.code)u.push(`Điểm lấy: ${m.name}`)});
  const n=S.tasks.filter(t=>t.dest===l.code&&t.status!=='completed'&&t.status!=='failed').length;if(n)u.push(`${n} nhiệm vụ đang giao tới`);return u}
function locBlockers(l){const b=[];chargingAt(l.code).forEach(r=>b.push(`${r.id} đang sạc tại đây`));S.robots.filter(r=>r.home===l.code).forEach(r=>b.push(`là trạm của ${r.id}`));
  const n=S.tasks.filter(t=>t.dest===l.code&&t.status!=='completed'&&t.status!=='failed').length;if(n)b.push(`${n} nhiệm vụ chưa xong tới điểm này`);
  S.trips.filter(t=>t.status==='active').forEach(t=>{if(t.stops.some(s=>s.loc===l.code&&!s.done))b.push(`chuyến ${t.id} sắp đi qua`)});
  Object.entries(MTYPE).filter(([k,m])=>m.mode==='BATCH').forEach(([k,m])=>{const p=pickupOf(k,l.floor);if(p&&p.code===l.code&&S.tasks.some(t=>t.type===k&&t.floor===l.floor&&['pending','waiting_robot','assigned','in_progress'].includes(t.status)))b.push(`là điểm lấy của ${m.name} đang có nhiệm vụ`)});
  return b}
function pgLocs(){
  const L=S.locs.filter(l=>l.floor===S.floor),f=S.floors.find(x=>x.code===S.floor);
  return head('sc04','Đặt các điểm lên bản đồ: phòng thuốc, kho, khoa nhận, trạm rác, điểm gom rác, trạm sạc, đoạn hành lang. Sửa tên, loại, toạ độ hoặc xoá điểm không còn dùng.',
    `${floorTabs()}<button class="btn ${S.placing?'pri':''}" data-act="placeToggle">${S.placing?'Bấm lên bản đồ để đặt điểm…':'Thêm điểm'}</button>`)+
  (f?`<div class="map-wrap">${mapSVG(S.floor,{robots:false,labels:true,place:true})}</div>${legend()}`:'')+
  `<div class="card tbl-wrap"><table><thead><tr><th>Mã</th><th>Tên</th><th>Loại</th><th>Toạ độ</th><th>Đang được dùng</th><th></th></tr></thead><tbody>
  ${L.map(l=>`<tr><td class="mono">${l.code}</td><td>${esc(l.name)}</td><td>${LKIND[l.kind]}${isStation(l)?`<div class="muted" style="font-size:12px">${stPorts(l)} cổng sạc · ${chargingAt(l.code).length} đang dùng</div>`:''}</td><td class="num muted">${Math.round(l.x)}, ${Math.round(l.y)}</td><td class="muted" style="font-size:12.5px">${locUse(l).map(esc).join('<br>')||'—'}</td><td><div class="t-act"><button class="btn sm" data-act="modal" data-k="locEdit" data-c="${l.code}">Sửa</button><button class="btn sm danger" data-act="locDelAsk" data-c="${l.code}">Xoá</button></div></td></tr>`).join('')||'<tr><td colspan="6" class="muted">Tầng này chưa có vị trí nào. Bấm “Thêm điểm” rồi chọn trên bản đồ.</td></tr>'}</tbody></table></div>`;
}
function pgRobots(){
  const fs=fleetState(),susp=S.robots.filter(r=>r.suspended).length,attn=fs.maint+fs.fault;
  return head('sc05','Danh sách robot và các thao tác quản lý: sửa thông tin, tạm ngưng, kích hoạt lại, xoá. Robot mới gửi trạng thái đầu tiên thì chuyển sang Sẵn sàng.',
    `<button class="btn pri" data-act="modal" data-k="robot">Đăng ký robot</button>`)+
  `<div class="kpis">${kpi('Tổng robot',S.robots.length,`${S.floors.length} tầng · ${Object.keys(RTYPE).length} loại`)}${kpi('Đang làm việc',fs.work,`${fs.idle} sẵn sàng · ${fs.charge} đang sạc`)}${kpi('Tạm ngưng',susp,susp?'không nhận việc mới':'tất cả đang hoạt động')}${kpi('Cần chú ý',attn,attn?`${fs.fault} lỗi/mất kết nối · ${fs.maint} bảo trì`:'không có',{color:fs.fault?'var(--crit)':null})}</div>
  <div class="card tbl-wrap"><table><thead><tr><th>Robot</th><th>Tầng · trạm sạc</th><th>Pin</th><th>Trạng thái</th><th></th></tr></thead><tbody>
  ${S.robots.map(r=>`<tr><td><b class="nw">${r.id}</b><div>${rtChip(r.type)}</div>${r.note?`<div class="muted" style="font-size:12px">${esc(r.note)}</div>`:''}</td><td>${r.floor}<div class="muted" style="font-size:12px">${esc(locName(r.home))}${r.state==='charging'&&r.station?` · đang sạc tại ${esc(locName(r.station))}`:''}</div></td><td style="width:100px">${batBar(r.battery)}<div class="muted num" style="font-size:12px">${Math.round(r.battery)}%</div></td><td>${rsChip(r)}</td>
   <td><div class="t-act"><button class="btn sm" data-act="modal" data-k="robotEdit" data-id="${r.id}">Sửa</button>${r.suspended?`<button class="btn sm pri" data-act="robotResume" data-id="${r.id}">Kích hoạt lại</button>`:`<button class="btn sm" data-act="robotSusp" data-id="${r.id}">Tạm ngưng</button>`}<button class="btn sm danger" data-act="robotDelAsk" data-id="${r.id}">Xoá</button></div></td></tr>`).join('')||'<tr><td colspan="5" class="muted">Chưa có robot. Bấm “Đăng ký robot”.</td></tr>'}</tbody></table></div>
  ${S.retired.length?`<div class="card tbl-wrap"><h2>Robot đã xoá (${S.retired.length})</h2><table><thead><tr><th>Robot</th><th>Loại</th><th>Tầng</th><th>Xoá lúc</th><th>Bởi</th></tr></thead><tbody>${S.retired.map(x=>`<tr><td><b>${x.id}</b></td><td>${rtChip(x.type)}</td><td>${x.floor}</td><td class="num">${hhmm(x.retiredT)}</td><td>${esc(x.by)}</td></tr>`).join('')}</tbody></table><p class="muted" style="font-size:12.5px;margin:8px 0 0">Lịch sử nhiệm vụ và sự cố của robot đã xoá vẫn được giữ trong hàng đợi và nhật ký.</p></div>`:''}
    <div class="card tbl-wrap"><h2>Loại robot</h2><table><thead><tr><th>Loại</th><th>Tên</th><th>Số ngăn</th><th>Tải mỗi ngăn</th><th>Tải trọng</th><th>Tốc độ</th><th>Nhà / trạm sạc</th><th>Robot đang dùng</th><th></th></tr></thead><tbody>
   ${Object.entries(RTYPE).map(([k,v])=>`<tr><td>${rtChip(k)}</td><td><b>${esc(v.name)}</b><div class="muted" style="font-size:12px">${esc(v.desc||'')}</div></td><td class="num">${v.slots||'—'}${v.slots?`<div class="muted" style="font-size:12px">${esc(v.slotDim||'')}</div>`:''}</td><td class="num">${v.slots?v.slotKg+' kg':'—'}</td><td class="num">${v.payload} ${v.payloadUnit||'kg'}</td><td class="num">${v.speed} m/s</td><td>${esc(v.homeLabel)}</td><td class="num">${S.robots.filter(r=>r.type===k).length}</td><td><div class="t-act"><button class="btn sm" data-act="modal" data-k="rtype" data-id="${k}">Sửa</button></div></td></tr>`).join('')}</tbody></table></div>
  <div class="note">Giả định về ngăn, tải trọng và thời gian chờ của từng loại robot ở màn <a href="#" data-act="nav" data-r="sc06">Loại nhiệm vụ & luật</a>.</div>
  <div class="note"><b>Tạm ngưng</b>: robot không nhận việc mới và không nằm trong kế hoạch điều phối; robot đang chạy sẽ ngưng sau khi về trạm. <b>Xoá</b>: chỉ khi robot không có chuyến và không còn sự cố mở. Robot khác loại không thay nhau (BR-13). Mỗi robot gắn cố định một tầng (BR-29).</div>`;
}
function pgConfig(){
  const c=S.config,usedR=k=>S.robots.filter(r=>r.type===k).length,usedT=k=>S.tasks.filter(t=>t.type===k).length;
  return head('sc06','Mọi giá trị dưới đây là dữ liệu cấu hình (BR-28). Đổi xong bấm Lưu, không cần sửa code. Loại nhiệm vụ sửa trực tiếp trong bảng; loại robot ở màn Robot, danh mục hàng ở màn Danh mục hàng.',`<button class="btn pri" data-act="saveCfg">Lưu cấu hình</button>`)+
  `<div class="grid g2"><div class="card"><h2>Ngưỡng & thời gian</h2><div class="form">
    <label class="f">Thời gian dừng mỗi điểm khi vận hành (giây)<input id="c-stopProd" type="number" min="5" value="${c.stopProd}"></label>
    <label class="f">Pin thấp, không nhận chuyến (%)<input id="c-lowBat" type="number" min="5" max="60" value="${c.lowBat}"></label>
    <label class="f">Lịch định kỳ chờ tối đa (phút)<input id="c-schedWait" type="number" min="1" value="${c.schedWait}"></label>
    <label class="f">Mất kết nối sau (giây)<input id="c-timeout" type="number" min="2" value="${c.timeout}"></label></div></div>
   <div class="card"><h2>Mức ưu tiên (điểm cơ bản, BR-07)</h2><div class="form">${Object.keys(PRI).map(k=>`<label class="f">${PRI[k]} (${k})<input id="c-lv-${k}" type="number" value="${c.levels[k]}"></label>`).join('')}</div>
    <p class="muted" style="font-size:12.5px;margin:10px 0 0">Điểm ưu tiên = điểm mức + cộng theo hạn (≤30 phút +25, ≤60 +15, ≤120 +5) + cộng theo thời gian chờ (tối đa +20). Điểm phải tăng dần: Thường &lt; Cao &lt; Khẩn.</p>
    <h2 style="margin-top:14px">Mục tiêu của AI (NSF-02)</h2><div class="form">${Object.keys(PRI).map(k=>`<label class="f">Trọng số ${PRI[k]} khi tính trễ<input id="c-w-${k}" type="number" min="1" value="${c.w[k]}"></label>`).join('')}<label class="f">β: phút có trọng số đổi cho 1 mét<input id="c-beta" type="number" step="0.001" min="0" max="1" value="${c.beta}"></label></div>
    <p class="muted" style="font-size:12.5px;margin:10px 0 0">AI chọn kế hoạch có <b>tổng phút trễ × trọng số</b> nhỏ nhất. Nếu bằng nhau thì chọn kế hoạch giao sớm và đi ít đường hơn (Σ trọng số × thời điểm giao + β × quãng đường).</p></div></div>
  <div class="card tbl-wrap"><h2>Loại nhiệm vụ</h2><table><thead><tr><th>Mã</th><th>Tên</th><th>Robot thực hiện</th><th>Điểm lấy hàng</th><th>Cách nhận việc</th><th>Xác nhận giao hàng</th><th>Trạng thái</th><th>Hôm nay</th><th></th></tr></thead><tbody>
   ${Object.entries(MTYPE).map(([k,m])=>`<tr class="${m.enabled?'':'off'}"><td class="mono">${k}</td><td><b>${esc(m.name)}</b><div class="muted" style="font-size:12px">${esc(m.desc||'')}</div></td><td>${rtChip(m.robot)}</td>
    <td style="font-size:12.5px">${m.mode==='BATCH'?S.floors.map(f=>{const p=pickupOf(k,f.code);return `<div>${f.code}: ${p?esc(p.name):'<span style="color:var(--warn)">chưa đặt</span>'}</div>`}).join(''):(k==='WASTE_COLLECTION'?'Mọi điểm gom rác của tầng':'Các đoạn hành lang của tầng')}</td>
    <td>${m.mode==='BATCH'?'Import theo lô':'Lịch định kỳ'}</td><td style="font-size:12.5px">${confCell(m)}</td><td><span class="chip ${m.enabled?'ok':''}">${m.enabled?'Đang bật':'Đang tắt'}</span></td><td class="num">${usedT(k)}</td>
    <td><div class="t-act"><button class="btn sm" data-act="modal" data-k="mtype" data-id="${k}">Sửa</button><button class="btn sm" data-act="mtypeToggle" data-id="${k}">${m.enabled?'Tắt':'Bật'}</button></div></td></tr>`).join('')}
  </tbody></table></div>
  <div class="note">Loại robot và số ngăn ở màn <a href="#" data-act="nav" data-r="sc05">Robot</a>; danh mục hàng và sức chứa mỗi ngăn ở màn <a href="#" data-act="nav" data-r="sc08">Danh mục hàng</a>.</div>`+assumptionCard();
}
function pgItems(){return head('sc08','Món hàng robot được chở và số lượng tối đa vừa một ngăn. Món không có trong danh mục thì không tạo được nhiệm vụ (C3); số lượng vượt sức chứa một ngăn được tự tách (C2, BR-34).')+
  `<div class="kpis">${kpi('Mặt hàng',S.items.length,batchTypes().map(k=>MTYPE[k].name+': '+S.items.filter(i=>i.type===k).length).join(' · '))}${kpi('File mẫu import',TPL_VER,'sinh lại mỗi khi danh mục đổi')}</div>
  <div class="card tbl-wrap"><h2>Danh mục mặt hàng & sức chứa mỗi ngăn</h2><p class="muted" style="font-size:12.5px;margin:-4px 0 10px">Tối đa mỗi ngăn × khối lượng một đơn vị không được vượt tải mỗi ngăn của robot. Đổi sức chứa chỉ áp dụng cho các yêu cầu tạo sau.</p>${itemsTable(true)}</div>`}
function pgLogs(){
  const Q=S.logQ,names=[...new Set(S.logs.map(l=>l.who))],acts=[...new Set(S.logs.map(l=>l.act))].sort();
  const roleOf=w=>{const u=S.users.find(x=>x.name===w);return u?ROLE[u.role]:'Hệ thống'};
  let L=S.logs.slice().reverse().filter(l=>(Q.who==='all'||l.who===Q.who)&&(Q.act==='all'||l.act===Q.act)&&(!Q.q||(l.obj+' '+l.act+' '+l.who).toLowerCase().includes(Q.q.toLowerCase())));
  const total=L.length;L=L.slice(0,300);
  return head('sc07','Ai làm gì, lúc nào. Ghi cả thao tác của người dùng lẫn sự kiện hệ thống.'+(can()||S.role==='admin'?'':' Bạn đang xem ở chế độ chỉ xem.'),`<button class="btn" data-act="tpl2">Xuất nhật ký (.csv)</button>`)+
  `<div class="fbar"><label class="f" style="flex-direction:row;align-items:center;gap:6px">Người thao tác<select id="lg-who" data-chg="logQ"><option value="all">Tất cả</option>${names.map(n=>`<option ${Q.who===n?'selected':''}>${esc(n)}</option>`).join('')}</select></label>
   <label class="f" style="flex-direction:row;align-items:center;gap:6px">Hành động<select id="lg-act" data-chg="logQ"><option value="all">Tất cả</option>${acts.map(n=>`<option ${Q.act===n?'selected':''}>${esc(n)}</option>`).join('')}</select></label>
   <label class="f" style="flex-direction:row;align-items:center;gap:6px">Tìm<input id="lg-q" data-chg="logQ" value="${esc(Q.q)}" placeholder="mã robot, nhiệm vụ…"></label>
   <span class="muted" style="font-size:12.5px">${total} dòng${total>300?' · hiển thị 300 dòng mới nhất':''}</span></div>
  <div class="card tbl-wrap"><table><thead><tr><th>Giờ</th><th>Người / hệ thống</th><th>Vai trò</th><th>Hành động</th><th>Đối tượng</th></tr></thead><tbody>
  ${L.map(l=>`<tr><td class="mono">${l.t}</td><td>${esc(l.who)}</td><td class="muted">${roleOf(l.who)}</td><td>${esc(l.act)}</td><td>${esc(l.obj)}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">Không có dòng nào khớp bộ lọc.</td></tr>'}</tbody></table></div>`;
}


/* ---- SC-23 Hiệu suất robot (Supervisor): một bảng, mỗi dòng một robot ---- */
const lowCls=(v,goal)=>v!=null&&v<goal?'low':'';
const cellPct=(v,goal)=>v==null?'<span class="muted">—</span>':`<span class="${lowCls(v,goal)}" ${lowCls(v,goal)?`title="Thấp hơn mục tiêu ${pctS(goal)}"`:''}>${lowCls(v,goal)?'▾ ':''}${pctS(v)}</span>`;
function pgPerf(){
  const P=S.perf;if(P.floor!=='all'&&!S.floors.find(f=>f.code===P.floor))P.floor='all';
  const F=fleetStats(r=>P.floor==='all'||r.floor===P.floor);
  const list=[...F.rs].sort((a,b)=>(a.s.score??101)-(b.s.score??101)||a.r.id.localeCompare(b.r.id));
  return head('sc23','Mỗi robot một dòng, tính từ 06:00 hôm nay. Cùng nguồn số liệu với Tổng quan, Hàng chờ và Cảnh báo & sự cố.')+
  `<div class="fbar"><span class="lbl">Tầng</span><div class="seg-tabs" role="group" aria-label="Tầng">${[['all','Tất cả']].concat(S.floors.map(f=>[f.code,f.code])).map(([k,v])=>`<button class="${P.floor===k?'on':''}" data-act="perfF" data-k="${k}">${v}</button>`).join('')}</div></div>
  <div class="kpis">
    ${kpi('Điểm hiệu suất TB',F.score==null?'—':F.score,`${ratingChip(F.score)} · ${F.scoredN}/${F.rs.length} robot có điểm`)}
    ${kpi('Hoàn thành',pctS(F.completion),`${F.done} xong · ${F.failed} thất bại · mục tiêu ${pctS(GOAL.done)}`,{meter:F.completion==null?null:F.completion*100,mk:mkCls(F.completion,GOAL.done),goal:GOAL.done*100})}
    ${kpi('Giao đúng hạn',pctS(F.ontime),F.dlN?`${F.dlN-F.lateN}/${F.dlN} đơn có hạn · mục tiêu ${pctS(GOAL.ontime)}`:'chưa có đơn có hạn',{meter:F.ontime==null?null:F.ontime*100,mk:mkCls(F.ontime,GOAL.ontime),goal:GOAL.ontime*100})}
    ${kpi('Độ sẵn sàng',pctS(F.avail),`mục tiêu ${pctS(GOAL.avail)}`,{meter:F.avail==null?null:F.avail*100,mk:mkCls(F.avail,GOAL.avail),goal:GOAL.avail*100})}
  </div>
  <section class="card"><div class="ch-head"><div><h2>Hiệu suất theo robot</h2><p>Xếp điểm thấp lên đầu để thấy robot cần theo dõi. Bấm một dòng để xem chi tiết robot. Số có ▾ là thấp hơn mục tiêu.</p></div></div>
  <div class="tbl-wrap"><table><thead><tr><th>Robot</th><th>Điểm</th><th>Hoàn thành</th><th>Giao đúng hạn</th><th>Sẵn sàng</th><th>Quãng đường</th><th>Sự cố</th></tr></thead><tbody>
  ${list.map(({r,s})=>`<tr class="click" data-act="robot" data-id="${r.id}"><td><b class="nw">${r.id}</b><div class="muted" style="font-size:12px">${RTYPE[r.type].name} · ${r.floor}</div></td><td class="num">${s.score==null?'<span class="muted">—</span>':`<b>${s.score}</b>`}<div>${ratingChip(s.score)}</div></td><td class="num">${cellPct(s.completion,GOAL.done)}<div class="muted" style="font-size:12px">${s.done}/${s.done+s.failed}</div></td><td class="num">${cellPct(s.ontime,GOAL.ontime)}<div class="muted" style="font-size:12px">${s.dlN?`${s.dlN-s.lateN}/${s.dlN} đơn`:''}</div></td><td class="num">${cellPct(s.avail,GOAL.avail)}</td><td class="num">${fnum(s.dist)} m<div class="muted" style="font-size:12px">${s.trips} chuyến</div></td><td class="num">${s.incs}${s.incsOpen?` <span class="chip crit plain">${s.incsOpen} mở</span>`:''}</td></tr>`).join('')||'<tr><td colspan="7" class="muted">Không có robot ở tầng này.</td></tr>'}</tbody></table></div></section>
  <div class="note"><b>Cách tính.</b> Điểm = 40% hoàn thành + 25% giao đúng hạn + 35% độ sẵn sàng (phần chưa có dữ liệu thì bỏ ra và tính lại trọng số). Hoàn thành = xong / (xong + thất bại). Giao đúng hạn = đơn xong trước hạn chót / đơn có hạn. Sẵn sàng = 1 − (thời gian lỗi, mất kết nối, bảo trì) / thời gian quan sát; thời gian tạm ngưng không tính. Mốc điểm: từ 90 là Tốt, 75 là Ổn định, 60 là Cần theo dõi.${S.retired.length?` Không gồm ${S.retired.length} robot đã xoá.`:''}</div>`;
}
/* Thẻ gọn ở màn chi tiết robot (Operator, Supervisor); Administrator không xem hiệu suất. */
function perfStrip(r){if(S.role==='admin')return '';const s=robotStats(r);
  return `<div class="card"><div class="trip-h" style="margin-bottom:10px"><h2 style="margin:0">Hiệu suất hôm nay</h2>${S.role==='sup'?`<button class="btn sm" data-act="perfGo" data-id="${r.id}">Xem bảng hiệu suất</button>`:''}</div>
   <div class="rd-grid">${mini(s.score==null?'—':s.score,'Điểm',ratingChip(s.score))}${mini(`${s.done}`,'Nhiệm vụ xong',s.failed?`${s.failed} thất bại`:'không thất bại')}${mini(pctS(s.ontime),'Giao đúng hạn',s.dlN?`${s.dlN-s.lateN}/${s.dlN} đơn có hạn`:'chưa có đơn có hạn')}${mini(s.incs,'Sự cố',s.incsOpen?`${s.incsOpen} đang mở`:'')}</div></div>`}
/* ---- SC-00 Bản đồ màn hình ---- */
const FLOWS = {
  op:[['SC-01','SC-13','Đăng nhập'],['SC-13','SC-14','Bấm robot'],['SC-13','SC-16','Có sự cố'],['SC-10','SC-11','Tạo lô'],['SC-11','SC-13','Phát lệnh'],['SC-12','SC-11','Còn việc chờ'],['SC-14','SC-16','Ngắt kết nối / báo lỗi'],['SC-16','SC-14','Xem robot'],['SC-15','SC-13','Tới giờ chạy lịch'],['SC-13','SC-18','Xem trạm sạc'],['SC-13','SC-14','Robot chờ khoa lấy hàng → xem ngăn và cảm biến'],['SC-12','SC-11','Giao không thành công → giao lại'],['SC-11','SC-17','Phát lệnh → theo dõi chuyến'],['SC-12','SC-19','Xem nhiệm vụ đã xong']],
  sup:[['SC-01','SC-20','Đăng nhập'],['SC-20','SC-16','Xem sự cố đang mở'],['SC-20','SC-12','Xem nhiệm vụ quá hạn'],['SC-20','SC-23','Xem hiệu suất robot'],['SC-23','SC-14','Chi tiết robot (chỉ xem)'],['SC-22','SC-22','Mở chi tiết lô']],
  admin:[['SC-01','SC-03','Đăng nhập'],['SC-03','SC-04','Sửa vị trí'],['SC-04','SC-05','Có trạm sạc → đăng ký robot'],['SC-05','SC-06','Cấu hình luật'],['SC-02','SC-07','Xem nhật ký']],
};
const PROPOSED = {op:['sc18'],sup:['sc07','sc12','sc15','sc16','sc18','sc23'],admin:['sc18']}; // màn hình thêm so với Final Scope v3.1, cần nhóm chốt
function pgMapOfScreens(){
  const ids=Object.keys(SCREENS).filter(k=>k!=='sc00'&&k!=='mqtt');
  return head('sc00','Danh sách màn hình theo vai trò, luồng chuyển màn chính và ma trận phân quyền. Bấm một màn để mở thử với đúng vai trò.')+
  `<div class="grid g2">${['op','sup','admin'].map(r=>`<div class="card"><h2>${ROLE[r]}</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">
    <div class="screen-tile" data-act="login" data-role="${r}"><span class="mono muted">SC-01</span><b>Đăng nhập</b><span class="muted" style="font-size:12px">UC-01</span></div>
    ${ids.filter(k=>SCREENS[k].roles.includes(r)).map(k=>`<div class="screen-tile" data-act="jump" data-role="${r}" data-r="${k}"><span class="mono muted">${SCREENS[k].code}</span><b>${SCREENS[k].t}</b><span class="muted" style="font-size:12px">${SCREENS[k].uc.join(', ')}${(PROPOSED[r]||[]).includes(k)?' · đề xuất':''}</span></div>`).join('')}</div>
    <h2 style="margin-top:14px">Luồng chính</h2><div class="flow">${FLOWS[r].map(f=>`<div class="tr"><span class="mono">${f[0]}</span><span class="muted">→ ${f[1]}</span><span>${f[2]}</span></div>`).join('')}</div></div>`).join('')}</div>
  <div class="card tbl-wrap"><h2>Ma trận phân quyền (Screen Authorization)</h2><table><thead><tr><th>Màn hình</th><th>Operator</th><th>Supervisor</th><th>Administrator</th></tr></thead><tbody>
  <tr><td><span class="mono">SC-01</span> Đăng nhập</td><td>✓</td><td>✓</td><td>✓</td></tr>
  ${ids.map(k=>{const s=SCREENS[k];const cell=r=>{if(!s.roles.includes(r))return '<span class="muted">—</span>';const vo=(VIEWONLY[r]||[]).includes(k),pr=(PROPOSED[r]||[]).includes(k);return (vo?'Chỉ xem':'✓')+(pr?' <span class="chip warn plain" title="Không có trong Final Scope v3.1, cần nhóm chốt">đề xuất</span>':'')};return `<tr><td><span class="mono">${s.code}</span> ${s.t}</td><td>${cell('op')}</td><td>${cell('sup')}</td><td>${cell('admin')}</td></tr>`}).join('')}</tbody></table>
  <p class="muted" style="font-size:12.5px;margin:10px 0 0">Mục “đề xuất” là màn hình hoặc quyền xem thêm so với Final Scope v3.1: Supervisor xem Hàng đợi (UC-13), Lịch định kỳ (UC-16), Trung tâm sự cố (UC-17), Nhật ký (UC-07) ở chế độ chỉ xem, và màn Hiệu suất robot (SC-23). Administrator không có mục đánh giá hiệu suất. Supervisor vẫn không có quyền vận hành (BR-30). <b>Theo nhóm chốt (v7):</b> không có vai trò Nhân viên khoa; robot tự xác nhận giao hàng bằng cảm biến ngăn (UC-22, BR-31, BR-32), file bệnh viện là tổng nhu cầu và hệ thống tự chia đơn theo sức chứa ngăn (BR-34). Màn Trạm sạc (SC-18, UC-23, BR-33) là đề xuất. Số UC và BR mới cần nhóm chốt.</p></div>`;
}

/* ================= MODAL ================= */
let MODAL=null;
function openModal(k,d,keep){tipHide();MODAL={k,d:d||{},keep:!!keep};renderModal()}
function closeModal(){MODAL=null;renderModal()}
const mv=id=>{const e=document.getElementById(id);return e?e.value:''};
function mErr(msg){const e=document.getElementById('m-err');if(e){e.textContent=msg;e.hidden=false;if(e.scrollIntoView)e.scrollIntoView({block:'nearest'})}else toast(msg,'crit');return false}
const mFoot=(act,label,extra='')=>`<p class="m-err" id="m-err" role="alert" hidden></p><div class="actions" style="justify-content:flex-end"><button class="btn" data-act="close">Đóng</button><button class="btn pri" data-act="${act}"${extra}>${label}</button></div>`;
const PICK_KINDS=['PHARMACY','STORAGE','SPECIMEN'];
const RPFX={MED_CART:'MED',SUPPLY_CART:'SUP',WASTE_CART:'WASTE',CLEAN_BOT:'CLEAN'};
const robotIdTaken=id=>!!robot(id)||S.retired.some(x=>x.id===id);
function nextRobotId(type){const p=RPFX[type]||String(type).split('_')[0];let n=1,id;do{id=p+'-'+String(n).padStart(2,'0');n++}while(robotIdTaken(id));return id}
const homesFor=(type,floor)=>S.locs.filter(l=>l.floor===floor&&l.kind===RTYPE[type].homeKind);
const robotFresh=r=>!S.tasks.some(t=>t.robotId===r.id)&&!S.trips.some(t=>t.robotId===r.id)&&!S.incidents.some(i=>i.robotId===r.id);
const readRobotForm=()=>({id:mv('r-id'),type:mv('r-type'),floor:mv('r-floor'),home:mv('r-home'),note:mv('r-note').trim()});
function initModal(k,d){
  if(k==='robot'){const type='MED_CART',id=nextRobotId(type);return {mode:'new',id,auto:id,type,floor:S.floors[0]?S.floors[0].code:'',home:'',note:''}}
  if(k==='robotEdit'){const r=robot(d.id);return r?{mode:'edit',id:r.id,type:r.type,floor:r.floor,home:r.home,note:r.note||''}:null}
  if(k==='userEdit')return S.users.find(x=>x.u===d.u)?{u:d.u}:null;
  if(k==='floorEdit')return S.floors.find(x=>x.code===d.f)?{f:d.f}:null;
  if(k==='locEdit')return loc(d.c)?{c:d.c}:null;
  if(k==='mtype')return MTYPE[d.id]?{id:d.id}:null;
  if(k==='rtype')return RTYPE[d.id]?{id:d.id}:null;
  if(k==='item')return S.items.find(x=>x.code===d.id)?{id:d.id}:null;
  return d}

function robotModal(d){
  const edit=d.mode==='edit',r=edit?robot(d.id):null,fresh=!edit||robotFresh(r),T=RTYPE[d.type];
  const homes=homesFor(d.type,d.floor),home=homes.some(h=>h.code===d.home)?d.home:(homes[0]?homes[0].code:'');
  return `<h2>${edit?`Sửa robot ${esc(d.id)}`:'Đăng ký robot'}</h2><div class="form">
   <label class="f">Mã robot${edit?' (không đổi, gắn với MQTT topic)':''}<input id="r-id" value="${esc(d.id)}" ${edit?'readonly':''} maxlength="20" autocomplete="off"></label>
   <label class="f">Loại<select id="r-type" data-chg="robotForm" ${fresh?'':'disabled'}>${Object.keys(RTYPE).map(k=>`<option value="${k}" ${k===d.type?'selected':''}>${esc(RTYPE[k].name)}</option>`).join('')}</select></label>
   <label class="f">Tầng<select id="r-floor" data-chg="robotForm" ${fresh?'':'disabled'}>${S.floors.map(f=>`<option value="${f.code}" ${f.code===d.floor?'selected':''}>${esc(f.name)}</option>`).join('')}</select></label>
   <label class="f">Trạm sạc / nhà<select id="r-home">${homes.map(h=>`<option value="${h.code}" ${h.code===home?'selected':''}>${esc(h.name)}</option>`).join('')||'<option value="">— chưa có —</option>'}</select></label>
   <label class="f">Số ngăn<input id="r-slots" value="${T.slots||'Không có ngăn'}" readonly></label>
   <label class="f" style="grid-column:1/-1">Ghi chú (tuỳ chọn)<input id="r-note" value="${esc(d.note)}" maxlength="80" placeholder="VD: Robot dự phòng, thay pin tháng 11"></label></div>
   ${edit&&!fresh?`<p class="muted" style="font-size:12.5px;margin:0">Robot đã có lịch sử vận hành nên không đổi loại và tầng (BR-29). Cần chuyển tầng thì xoá rồi đăng ký lại.</p>`:''}
   ${homes.length?'':`<div class="note warn">Tầng này chưa có điểm “${esc(T.homeLabel)}” (${esc(LKIND[T.homeKind])}). Thêm điểm đó ở màn Vị trí & điểm dừng trước.</div>`}
   <p class="muted" style="font-size:12.5px;margin:0">Số ngăn lấy theo loại robot, sửa ở màn Loại nhiệm vụ & luật.${edit?'':' Robot mới gửi trạng thái đầu tiên thì chuyển sang Sẵn sàng.'}</p>
   ${mFoot('saveRobot',edit?'Lưu':'Đăng ký',homes.length?'':' disabled')}`}

function userModal(d){
  const edit=!!d.u,u=edit?S.users.find(x=>x.u===d.u):null;if(edit&&!u)return '<p>Tài khoản không còn tồn tại.</p><div class="actions"><button class="btn" data-act="close">Đóng</button></div>';
  const me=edit&&S.user&&S.user.u===u.u,lastA=edit&&isLastAdmin(u),lock=me||lastA;
  return `<h2>${edit?'Sửa người dùng':'Thêm người dùng'}</h2><div class="form">
   <label class="f">Họ tên<input id="u-name" value="${esc(edit?u.name:'')}" maxlength="60" placeholder="VD: Võ Minh Tâm"></label>
   <label class="f">Tên đăng nhập${edit?' (không đổi)':''}<input id="u-u" value="${esc(edit?u.u:'')}" ${edit?'readonly':''} maxlength="32" placeholder="VD: Operator4" autocomplete="off"></label>
   <label class="f">Vai trò<select id="u-role" ${lock?'disabled':''}>${Object.entries(ROLE).filter(([k])=>k!=='admin'||(edit&&u.role==='admin')).map(([k,v])=>`<option value="${k}" ${edit&&u.role===k?'selected':''}>${v}</option>`).join('')}</select></label>
   <label class="f">Tầng phụ trách (chỉ Operator)<select id="u-floor">${S.floors.map(f=>`<option value="${f.code}" ${edit&&u.floor===f.code?'selected':''}>${esc(f.name)}</option>`).join('')}</select></label></div>
   <p class="muted" style="font-size:12.5px;margin:0">Mỗi Operator chỉ thấy và điều phối tầng được gán. Supervisor và Administrator thấy mọi tầng.</p>
   ${lock?`<p class="muted" style="font-size:12.5px;margin:0">${me?'Đây là tài khoản bạn đang đăng nhập nên không tự đổi vai trò được.':protMsg(u)+' nên không đổi vai trò được.'}</p>`:''}
   ${edit?'':`<p class="muted" style="font-size:12.5px;margin:0">Sau khi bấm Thêm, hệ thống tự sinh mật khẩu tạm và hiện một lần. Người dùng phải đổi mật khẩu ở lần đăng nhập đầu.</p>`}
   ${mFoot('saveUser',edit?'Lưu':'Thêm')}`}

function floorModal(d){
  const edit=!!d.f,f=edit?S.floors.find(x=>x.code===d.f):null;if(edit&&!f)return '<p>Tầng không còn tồn tại.</p><div class="actions"><button class="btn" data-act="close">Đóng</button></div>';
  return `<h2>${edit?`Sửa tầng ${esc(f.code)}`:'Thêm tầng'}</h2><div class="form">
   <label class="f">Mã tầng${edit?' (không đổi, đã gắn với vị trí và lịch sử)':''}<input id="fl-code" value="${esc(edit?f.code:'')}" ${edit?'readonly':''} maxlength="8" placeholder="VD: F4"></label>
   <label class="f">Tên hiển thị<input id="fl-name" value="${esc(edit?f.name:'')}" maxlength="60" placeholder="VD: Tầng 4 — Khối Nhi"></label>
   <label class="f" style="grid-column:1/-1">Mô tả (tuỳ chọn)<input id="fl-desc" value="${esc(edit?(f.desc||''):'')}" maxlength="100" placeholder="VD: Nhi, Sơ sinh, Phòng khám chiều"></label>
   ${edit?'':`<label class="f" style="grid-column:1/-1">Bản đồ ban đầu<select id="fl-copy">${S.floors.map((x,i)=>`<option value="${x.code}" ${i?'':'selected'}>Sao chép bố cục từ ${esc(x.name)}</option>`).join('')}<option value="">Bản đồ trống (tự đặt điểm ở màn Vị trí)</option></select></label>`}</div>
   <p class="muted" style="font-size:12.5px;margin:0">${edit?'Đổi tên chỉ đổi cách hiển thị. Mã vị trí, robot và lịch sử không bị ảnh hưởng.':'Sao chép bố cục để dựng nhanh tầng giống tầng đã có (vị trí, trạm sạc, điểm rác), sau đó sửa tên và toạ độ cho khớp thực tế. Ảnh nền tải lên ở thẻ tầng.'}</p>
   ${mFoot('saveFloor',edit?'Lưu':'Thêm')}`}

function locModal(d){
  const edit=!!d.c,l=edit?loc(d.c):null;if(edit&&!l)return '<p>Vị trí không còn tồn tại.</p><div class="actions"><button class="btn" data-act="close">Đóng</button></div>';
  const room=edit&&l.rw,kinds=room?ROOM_KINDS:Object.keys(LKIND),use=edit?locUse(l):[];
  let code=edit?l.code:'',n=S.locs.length;if(!edit){do{code=`${S.floor}-P${n++}`}while(loc(code))}
  return `<h2>${edit?`Sửa vị trí ${esc(l.code)}`:`Thêm điểm tại (${Math.round(d.x)}, ${Math.round(d.y)})`}</h2><div class="form">
   <label class="f">Mã${edit?' (không đổi)':''}<input id="l-code" value="${esc(code)}" ${edit?'readonly':''} maxlength="24"></label>
   <label class="f">Tên<input id="l-name" value="${esc(edit?l.name:'Điểm mới')}" maxlength="60"></label>
   <label class="f" style="grid-column:1/-1">Loại<select id="l-kind">${kinds.map(k=>`<option value="${k}" ${(edit?l.kind===k:k==='WASTE_POINT')?'selected':''}>${esc(LKIND[k])}</option>`).join('')}</select></label>
   ${room?'':`<label class="f">Số cổng sạc (chỉ cho trạm sạc)<input id="l-ports" type="number" min="1" max="8" value="${edit&&isStation(l)?stPorts(l):1}"></label>`}
   ${edit&&!room?`<label class="f">Toạ độ x (0 đến 1000)<input id="l-x" type="number" min="0" max="1000" value="${Math.round(l.x)}"></label><label class="f">Toạ độ y (0 đến 440)<input id="l-y" type="number" min="0" max="440" value="${Math.round(l.y)}"></label>`:''}</div>
   ${room?`<p class="muted" style="font-size:12.5px;margin:0">Phòng có ô cố định trên bản đồ nên chỉ đổi tên và loại.</p>`:''}
   ${use.length?`<p class="muted" style="font-size:12.5px;margin:0">Đang được dùng: ${use.map(esc).join('; ')}. Vì vậy chưa đổi loại được.</p>`:''}
   ${mFoot('saveLoc',edit?'Lưu':'Thêm')}`}

function mtypeModal(d){
  const k=d.id,m=MTYPE[k];if(!m)return '<p>Loại nhiệm vụ không còn tồn tại.</p>';
  const rts=Object.keys(RTYPE).filter(x=>m.mode==='BATCH'?RTYPE[x].slots>0:RTYPE[x].slots===0);
  const cf=m.mode==='BATCH'?`<label class="f">Thời gian chờ khoa lấy hàng (giây)<input id="mt-to" type="number" min="30" max="1800" value="${m.confirmTimeout||180}"></label>`:'';
  const pk=m.mode==='BATCH'?`<h2 style="font-size:14px;margin-top:4px">Điểm lấy hàng theo tầng (BR-04)</h2><div class="flow">${S.floors.map(f=>{
      const c=S.locs.filter(l=>l.floor===f.code&&PICK_KINDS.includes(l.kind)),cur=pickupOf(k,f.code),ov=m.pickups[f.code];
      return `<label class="kv"><span>${esc(f.name)}</span><select id="mt-pk-${f.code}"><option value="">Mặc định theo loại điểm (${esc(LKIND[m.pickupKind])})</option>${c.map(l=>`<option value="${l.code}" ${ov===l.code?'selected':''}>${esc(l.name)} · ${l.code}</option>`).join('')}</select></label><div class="muted kv-s">Đang dùng: ${cur?`<b>${esc(cur.name)}</b>`:'<span style="color:var(--warn)">chưa có điểm lấy, nhiệm vụ loại này bị từ chối khi nhập</span>'}</div>`}).join('')}</div>
     <p class="muted" style="font-size:12.5px;margin:0">Điểm giao vẫn là khoa hoặc phòng nhận cùng tầng (BR-05). Thêm điểm lấy mới ở màn Vị trí & điểm dừng.</p>`
    :`<p class="muted" style="font-size:12.5px;margin:0">Điểm đi qua: ${k==='WASTE_COLLECTION'?'mọi điểm gom rác của tầng, kết thúc ở trạm rác':'mọi đoạn hành lang của tầng'}. Thêm hoặc bớt điểm ở màn Vị trí & điểm dừng.</p>`;
  return `<h2>Sửa loại nhiệm vụ</h2><p class="muted" style="margin:-8px 0 0;font-size:12.5px"><span class="mono">${k}</span> · ${m.mode==='BATCH'?'Nhập theo lô':'Chạy theo lịch định kỳ'}. Cách nhận việc cố định theo Final Scope.</p>
   <div class="form"><label class="f">Tên hiển thị<input id="mt-name" value="${esc(m.name)}" maxlength="40"></label>
   <label class="f">Robot thực hiện<select id="mt-robot">${rts.map(x=>`<option value="${x}" ${x===m.robot?'selected':''}>${esc(RTYPE[x].name)}</option>`).join('')}</select></label>
   <label class="f" style="grid-column:1/-1">Mô tả<input id="mt-desc" value="${esc(m.desc||'')}" maxlength="100"></label>${cf}</div>${pk}
   ${mFoot('saveMtype','Lưu')}`}

function itemModal(d){const i=S.items.find(x=>x.code===d.id);if(!i)return '<p>Mặt hàng không còn tồn tại.</p>';const m=MTYPE[i.type],rt=RTYPE[m.robot];
  return `<h2>Sửa mặt hàng</h2><p class="muted" style="margin:-8px 0 0;font-size:12.5px"><span class="mono">${i.code}</span> · ${esc(m.name)} · ${esc(rt.name)}: ngăn ${esc(rt.slotDim||'')}, tối đa ${rt.slotKg} kg mỗi ngăn.</p>
   <div class="form"><label class="f">Tên mặt hàng<input id="it-name" value="${esc(i.name)}" maxlength="50"></label><label class="f">Đơn vị tính<input id="it-unit" value="${esc(i.unit)}" maxlength="12"></label>
   <label class="f">Khối lượng một đơn vị (kg)<input id="it-kg" type="number" min="0.001" max="30" step="0.001" value="${i.kg}"></label><label class="f">Số lượng tối đa mỗi ngăn<input id="it-cap" type="number" min="1" max="500" value="${i.cap}"></label>
   <label class="f">Quy cách đóng gói<input id="it-pack" value="${esc(i.pack)}" maxlength="60"></label><label class="f">Giới hạn bởi<input id="it-lim" value="${esc(i.lim)}" maxlength="40" placeholder="VD: Thể tích ngăn"></label></div>
   <p class="muted" style="font-size:12.5px;margin:0">Tối đa mỗi ngăn × khối lượng một đơn vị phải ≤ ${rt.slotKg} kg. Đổi sức chứa chỉ áp dụng cho các dòng nhập sau; đơn đã tạo giữ nguyên.</p>
   ${mFoot('saveItem','Lưu')}`}

function rtypeModal(d){
  const k=d.id,t=RTYPE[k];if(!t)return '<p>Loại robot không còn tồn tại.</p>';const n=S.robots.filter(r=>r.type===k).length;
  return `<h2>Sửa loại robot</h2><p class="muted" style="margin:-8px 0 0;font-size:12.5px"><span class="mono">${k}</span> · mã loại không đổi.</p>
   <div class="form"><label class="f">Tên hiển thị<input id="rt-name" value="${esc(t.name)}" maxlength="40"></label>
   <label class="f">Số ngăn chứa hàng${t.slots?'':' (loại này không có ngăn)'}<input id="rt-slots" type="number" min="1" max="12" value="${t.slots||0}" ${t.slots?'':'disabled'}></label>
   <label class="f">Tốc độ chạy (m/s)<input id="rt-speed" type="number" min="0.1" max="3" step="0.1" value="${t.speed}"></label>
   <label class="f">Tải tối đa mỗi ngăn (kg)${t.slots?'':' (không có ngăn)'}<input id="rt-skg" type="number" min="0.5" max="50" step="0.5" value="${t.slotKg||0}" ${t.slots?'':'disabled'}></label>
   <label class="f">Tải trọng tối đa (${t.payloadUnit||'kg'})<input id="rt-pl" type="number" min="1" max="200" value="${t.payload}"></label>
   <label class="f">Nơi robot về nghỉ và sạc<input id="rt-home" value="${esc(t.homeLabel)}" maxlength="40"></label>
   <label class="f" style="grid-column:1/-1">Mô tả<input id="rt-desc" value="${esc(t.desc||'')}" maxlength="100"></label></div>
   <p class="muted" style="font-size:12.5px;margin:0">Số ngăn áp dụng cho ${n} robot đang có loại này (BR-11). Số ngăn × tải mỗi ngăn không vượt tải trọng. Robot khác loại không thay nhau (BR-13).</p>
   ${mFoot('saveRtype','Lưu')}`}

function confirmModal(d){const bl=d.blockers||[];
  return `<h2>${esc(d.title)}</h2>${d.body||''}${bl.length?`<div class="note crit"><b>Chưa thực hiện được:</b><ul class="plain" style="margin:6px 0 0">${bl.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}
   <div class="actions" style="justify-content:flex-end"><button class="btn" data-act="close">${bl.length?'Đóng':'Quay lại'}</button>${bl.length?'':`<button class="btn danger" data-act="${d.act}" ${Object.entries(d.data||{}).map(([k,v])=>`data-${k}="${esc(v)}"`).join(' ')}>${esc(d.ok)}</button>`}</div>`}

function renderModal(){return inFloor(renderModal0)}
function renderModal0(){const el=document.getElementById('modal');if(!MODAL){el.innerHTML='';return}const {k,d}=MODAL;let b='';
  if(k==='mEdit')b=mEditModal(d);if(k==='mCancel')b=mCancelModal(d);if(k==='mInfo')b=mInfoModal(d);if(k==='tplInfo')b=tplModal();
  if(k==='release'){const p=S.plan,lt=Object.keys(p.reasons).length;b=`<h2>Phát lệnh ${p.trips.length} chuyến?</h2><div class="seq">${p.trips.map(t=>`<div class="s"><span class="n">${t.taskIds.length}</span><span><b>${t.robotId}</b> · lấy ở ${esc(locName(t.pickup))} → ${t.taskIds.map(id=>esc(locName(task(id).dest))).join(' → ')}</span><span></span></div>`).join('')}</div>${lt?`<div class="note warn">${lt} đơn sẽ trễ hạn. Phát lệnh nghĩa là Operator chấp nhận việc này.</div>`:''}<p class="muted">Mỗi robot nhận một lệnh MQTT <span class="mono">rmms/v1/&lt;robot&gt;/order</span>. Hệ thống kiểm tra lại robot ngay lúc phát. Sau khi phát lệnh, kế hoạch chỉ đổi được qua xử lý sự cố (BR-14).</p><div class="actions" style="justify-content:flex-end"><button class="btn" data-act="close">Quay lại</button><button class="btn pri" data-act="doRelease">Phát lệnh</button></div>`}
  if(k==='fail'){b=`<h2>Đánh dấu thất bại — ${d.id}</h2><label class="f">Lý do (bắt buộc, BR-25)<select id="failR"><option>Robot hỏng, hàng không giao kịp</option><option>Khoa từ chối nhận</option><option>Hết hạn, khoa đã tự lấy</option><option>Khác</option></select></label><div class="actions" style="justify-content:flex-end"><button class="btn" data-act="close">Huỷ thao tác</button><button class="btn danger" data-act="doFail" data-id="${d.id}">Xác nhận thất bại</button></div>`}
  if(k==='human'){const i=S.incidents.find(x=>x.id===d.id);const ops=S.users.filter(u=>u.role==='op'&&u.active);const load=n=>S.incidents.filter(x=>x.status==='open'&&x.human&&x.human.name===n).length;
    const mode=i&&i.type==='WRONG_SLOT'?'gọi khoa xác nhận rồi mang hàng bị lấy nhầm giao bù cho đúng khoa':i&&i.cargo==='onboard'?'tới chỗ robot, lấy hàng trong robot và giao các điểm còn lại bằng tay':i&&i.cargo==='pickup'?'tới điểm lấy hàng, lấy hàng và giao bằng tay':'tới làm nốt các điểm còn lại';
    b=`<h2>Cử Operator đến xử lý — ${d.id}</h2><p class="muted">Người được cử sẽ ${mode}. Sau khi giao xong, bạn xác nhận để đóng sự cố.</p><label class="f">Operator được cử<select id="humanWho">${ops.map(u=>`<option value="${esc(u.name)}" ${S.user&&u.name===S.user.name?'selected':''}>${esc(u.name)}${load(u.name)?' · đang xử lý '+load(u.name)+' sự cố':' · đang rảnh'}</option>`).join('')}</select></label><div class="actions" style="justify-content:flex-end"><button class="btn" data-act="close">Quay lại</button><button class="btn pri" data-act="doHuman" data-id="${d.id}">Cử người này</button></div>`}
  if(k==='pwTemp')b=pwTempModal(d);if(k==='pwChange')b=pwChangeModal();
  if(k==='user')b=userModal({});
  if(k==='userEdit')b=userModal(d);
  if(k==='floor')b=floorModal({});
  if(k==='floorEdit')b=floorModal(d);
  if(k==='robot'||k==='robotEdit')b=robotModal(d);
  if(k==='loc')b=locModal({x:d.x,y:d.y});
  if(k==='locEdit')b=locModal(d);
  if(k==='mtype')b=mtypeModal(d);
  if(k==='rtype')b=rtypeModal(d);
  if(k==='item')b=itemModal(d);
  if(k==='confirm')b=confirmModal(d);
  if(k==='sched'){const ts=schedTypes();b=`<h2>Tạo lịch định kỳ</h2>${ts.length?`<div class="form"><label class="f">Loại<select id="s-type">${ts.map(x=>`<option value="${x}">${esc(MTYPE[x].name)}</option>`).join('')}</select></label><label class="f">Tầng<select id="s-floor">${S.floors.map(f=>`<option value="${f.code}">${esc(f.name)}</option>`).join('')}</select></label><label class="f">Giờ chạy<input id="s-time" type="time" value="${hhmm(S.simT+180)}"></label><label class="f">Lặp lại<select id="s-rec"><option>Hằng ngày</option><option>Hằng tuần · T2, T4, T6</option></select></label></div><p class="muted">Gợi ý: đặt giờ chạy vài phút sau đồng hồ giả lập (${hhmm(S.simT)}) để xem robot tự chạy.</p>`:`<div class="note warn">Các loại nhiệm vụ chạy theo lịch đều đang tắt. Nhờ Administrator bật lại ở màn Loại nhiệm vụ & luật.</div>`}${mFoot('saveSched','Tạo lịch',ts.length?'':' disabled')}`}
  el.innerHTML=`<div class="modal-bg" data-act="bg"><div class="modal" role="dialog" aria-modal="true">${b}</div></div>`;
  if(!MODAL.keep){const f=el.querySelector('input:not([readonly]):not([disabled]):not([type=hidden]),select:not([disabled])');if(f)f.focus()}
  else if(MODAL.focus){const f=document.getElementById(MODAL.focus);if(f)f.focus()}
}

/* ================= RENDER ================= */
const PAGES={sc08:pgItems,sc17:pgTrips,sc19:pgMHist,sc18:pgStations,sc00:pgMapOfScreens,sc02:pgUsers,sc03:pgFloors,sc04:pgLocs,sc05:pgRobots,sc06:pgConfig,sc07:pgLogs,sc10:pgImport,sc11:pgPlan,sc12:pgQueue,sc13:pgLive,sc14:pgRobot,sc15:pgSched,sc16:pgInc,sc20:pgDash,sc21:pgReport,sc22:pgHist,sc23:pgPerf,mqtt:pgMqtt};
const LIVE=['sc13','sc14','sc12','sc17','sc20','sc21','sc23','sc16','sc15','sc18','mqtt'];
let mouseDown=false;addEventListener('pointerdown',()=>mouseDown=true);addEventListener('pointerup',()=>setTimeout(()=>mouseDown=false,50));
function protoBar(){return `<div class="proto"><b>PROTOTYPE v8.2</b>
  <select id="p-role" data-chg="role" aria-label="Đổi vai trò">${Object.entries(ROLE).map(([k,v])=>`<option value="${k}" ${S.role===k?'selected':''}>${v}</option>`).join('')}</select>
  ${S.role==='op'?`<select id="p-op" data-chg="opUser" aria-label="Đổi Operator">${S.users.filter(u=>u.role==='op'&&u.active&&(!u.mustChange||(S.user&&S.user.u===u.u))).map(u=>`<option value="${u.u}" ${S.user&&S.user.u===u.u?'selected':''}>${esc(u.name)} · ${esc(fname(u.floor))}</option>`).join('')}</select>`:''}
  <select id="p-speed" data-chg="speed" aria-label="Tốc độ mô phỏng"><option value="1" ${S.speed==1?'selected':''}>×1 thời gian thật</option><option value="10" ${S.speed==10?'selected':''}>×10</option><option value="30" ${S.speed==30?'selected':''}>×30</option></select>
  <label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="p-codes" data-chg="codes" ${S.showCodes?'checked':''}>Mã SC/UC/BR</label>
  ${S.role==='op'?`<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="p-guide" data-chg="guide" ${S.guideOn?'checked':''}>Thanh kịch bản</label>`:''}
  <label style="display:flex;gap:4px;align-items:center" title="Bật: cứ khoảng 7 đơn có 1 đơn khoa không lấy hàng, để thấy hết giờ → giao không thành công. Tắt: khoa luôn lấy hàng sau 15 đến 70 giây."><input type="checkbox" id="p-miss" data-chg="simMiss" ${S.simMiss?'checked':''}>Có khoa không lấy hàng (giả lập)</label>
  <button class="btn sm sim" data-act="nav" data-r="sc00">Bản đồ màn hình</button>
  ${S.role==='op'?`<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="p-ai" data-chg="aiDown" ${S.aiDown?'checked':''}>AI không phản hồi</label>`:''}</div>`}
function navHTML(){const open=S.incidents.filter(i=>i.status==='open').length,nf=S.files.filter(f=>f.arrived&&!f.opened).length;
  return NAV[S.role].map(([g,items])=>`<div class="nav-group">${g}</div><div class="nav">${items.map(k=>{
    const nrq=S.role==='admin'?openReqs().length:0;const bd=(k==='sc02'&&nrq)?`<span class="badge">${nrq}</span>`:k==='sc16'&&open?`<span class="badge">${open}</span>`:(k==='sc10'&&S.role==='op'&&nf)?`<span class="badge">${nf}</span>`:(k==='sc11'&&S.role==='op'&&S.plan&&S.plan.trips.length)?`<span class="badge" style="background:var(--accent);color:var(--accent-fg)">chờ</span>`:`<span class="code">${SCREENS[k].code}</span>`;
    return `<a class="${S.route===k||(S.route==='sc14'&&k==='sc13')?'on':''}" data-act="nav" data-r="${k}"><span>${SCREENS[k].t}</span>${bd}</a>`}).join('')}</div>`).join('')}
const myFloor=()=>S.role==='op'&&S.user&&S.user.floor?S.user.floor:null;
const offFloor=r=>{const f=myFloor();return !!(f&&r&&r.floor&&r.floor!==f)};
function ftoast(r,...a){if(!offFloor(r))toast(...a)}
function inFloor(fn){const f=myFloor();if(!f)return fn();
  const K=['tasks','robots','trips','incidents','schedules','locs','floors','batches'],keep={};K.forEach(k=>keep[k]=S[k]);
  const rf=Object.fromEntries(S.robots.map(r=>[r.id,r.floor])),tf=Object.fromEntries(S.trips.map(t=>[t.id,rf[t.robotId]]));
  try{S.tasks=keep.tasks.filter(t=>t.floor===f);S.robots=keep.robots.filter(r=>r.floor===f);S.trips=keep.trips.filter(t=>rf[t.robotId]===f);
    S.incidents=keep.incidents.filter(i=>!rf[i.robotId]||rf[i.robotId]===f);S.schedules=keep.schedules.filter(x=>x.floor===f);
    S.locs=keep.locs.filter(l=>l.floor===f);S.floors=keep.floors.filter(x=>x.code===f);S.batches=keep.batches.filter(b=>!(b.tripIds||[]).length||(b.tripIds||[]).some(id=>tf[id]===f));
    return fn()}finally{K.forEach(k=>S[k]=keep[k])}}
function render(){renderPage();hooks.changed()}
function renderShell0(){
  tipHide();const root=document.getElementById('root');
  if(S.route==='login'){root.innerHTML=pgLogin();return}
  if(S.route==='forgot'){root.innerHTML=pgForgot();const f=document.getElementById('fg-u');if(f)f.focus();return}
  if(S.route==='pwfirst'){root.innerHTML=pgPwFirst();const f=document.getElementById('pf-new');if(f)f.focus();return}
  root.innerHTML=inFloor(()=>`<div class="app"><aside class="side"><div class="brand"><b>RMMS</b><span>Điều phối robot · Bệnh viện mẫu</span></div><div id="nav">${navHTML()}</div>
    <div class="side-foot"><span><b>${esc(S.user.name)}</b><br><span class="muted">${ROLE[S.role]}${myFloor()?` · ${esc(fname(myFloor()))}`:' · mọi tầng'}</span></span><a href="#" data-act="pwOpen">Đổi mật khẩu</a><a href="#" data-act="logout">Đăng xuất</a></div></aside>
    <main class="main"><div class="topbar"><span class="clock" id="clock">${hhmmss(S.simT)} · T2 12/10</span>
      <button class="btn sm" data-act="clockToggle">${S.freeze?'Chạy tiếp':'Tạm dừng'}</button>${S.freeze?`<span class="chip warn plain">${S.freezeAuto?'Đồng hồ đứng yên tới lần phát lệnh đầu tiên':'Đã tạm dừng'}</span>`:''}
      <span class="muted" style="font-size:13px">Webots: đã kết nối · MQTT broker: OK</span><span class="sp"></span><span class="acct"><span class="muted" style="font-size:13px">${esc(S.user.name)} · ${ROLE[S.role]}${myFloor()?' · '+esc(fname(myFloor())):''}</span><button class="btn sm" data-act="pwOpen">Đổi mật khẩu</button><button class="btn sm" data-act="logout">Đăng xuất</button></span></div>
    ${S.role==='op'&&S.guideOn?`<div id="guide" class="guide">${guideInner()}</div>`:''}
    <div class="content" id="page">${PAGES[S.route]()}</div></main></div>${protoBar()}`);
}
function renderPage(){tipHide();hooks.changed();const p=document.getElementById('page');if(p)p.innerHTML=inFloor(()=>PAGES[S.route]())}
function loginArt(){return `<div class="login-art"><div><div class="mono" style="opacity:.7;letter-spacing:.1em">FA26SE205 · GFA26SE191</div><h1 style="margin-top:14px">Điều phối đội robot chở hàng trong bệnh viện</h1><p style="margin-top:12px">Nhập nhiệm vụ theo lô, AI ghép đơn và xếp lộ trình, theo dõi robot thời gian thực, xử lý sự cố mà không mất nhiệm vụ.</p></div>
    <div style="opacity:.9">${mapSVG('F2',{robots:true}).replace('fill="var(--surface)"','fill="transparent"')}</div></div>`}
function liErr(msg,id){const e=document.getElementById(id||'li-err');if(e){e.textContent=msg;e.hidden=!msg}else if(msg)toast(msg,'crit')}
function pgLogin(){
  return `<div class="login">${loginArt()}
   <div class="login-form"><div class="card"><h2 style="font-size:20px">Đăng nhập</h2>
    <label class="f">Tên đăng nhập<input id="li-u" autocomplete="username" autocapitalize="none" spellcheck="false"></label><label class="f">Mật khẩu<input id="li-p" type="password" autocomplete="current-password"></label>
    <p class="m-err" id="li-err" role="alert" hidden></p>
    <button class="btn pri" data-act="loginForm">Đăng nhập</button>
    <a href="#" data-act="forgotOpen" style="font-size:13px;align-self:flex-start">Quên mật khẩu?</a>
    <p class="muted" style="font-size:12.5px;margin:0">Hệ thống nội bộ, không có đăng ký. Chưa có tài khoản: liên hệ Administrator để được cấp.</p>
    <div class="muted" style="font-size:12.5px;border-top:1px solid var(--line);padding-top:12px">Prototype — vào nhanh theo vai trò (bỏ qua mật khẩu):</div>
    <div class="actions"><button class="btn sm" data-act="login" data-role="op">Operator</button><button class="btn sm" data-act="login" data-role="sup">Supervisor</button><button class="btn sm" data-act="login" data-role="admin">Administrator</button></div>
    <div class="tbl-wrap"><table class="demoacc"><thead><tr><th>Tài khoản mẫu</th><th>Tên đăng nhập</th><th>Mật khẩu</th></tr></thead><tbody>
     <tr><td>Administrator</td><td class="mono">Admin12345</td><td class="mono">admin123!@</td></tr>
     <tr><td>Supervisor</td><td class="mono">Supervisor1</td><td class="mono">supervisor123!@</td></tr>
     <tr><td>Operator T2</td><td class="mono">Operator1</td><td class="mono">operator123!@</td></tr>
     <tr><td>Operator T3</td><td class="mono">Operator2</td><td class="mono">operator123!@</td></tr></tbody></table></div>
    <a href="#" data-act="jump" data-role="op" data-r="sc00" style="font-size:13px">Xem bản đồ màn hình & phân quyền →</a></div></div></div>`;
}
// Quên mật khẩu: web nội bộ không gửi email. Người dùng gửi yêu cầu, Administrator xác minh rồi đặt lại và đưa mật khẩu tạm.
function pgForgot(){const f=S.forgot||{};
  return `<div class="login">${loginArt()}
   <div class="login-form"><div class="card"><h2 style="font-size:20px">Quên mật khẩu</h2>
   ${f.sent?`<div class="note ok">Đã ghi nhận yêu cầu cho tài khoản <b class="mono">${esc(f.u)}</b>.</div>
    <p style="margin:0">Nếu tên đăng nhập đúng và tài khoản đang hoạt động, Administrator sẽ thấy yêu cầu này. Hãy gặp hoặc gọi Administrator để nhận mật khẩu tạm; lần đăng nhập tới bạn sẽ đặt mật khẩu mới.</p>
    <p class="muted" style="font-size:12.5px;margin:0">Nếu bạn nhớ lại mật khẩu, cứ đăng nhập như thường; yêu cầu sẽ tự huỷ.</p>
    <button class="btn pri" data-act="logout">Quay lại đăng nhập</button>`
   :`<p style="margin:0">Hệ thống nội bộ không gửi email đặt lại. Nhập tên đăng nhập, yêu cầu sẽ được gửi tới Administrator; Administrator đặt lại và đưa bạn một mật khẩu tạm.</p>
    <label class="f">Tên đăng nhập<input id="fg-u" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="32"></label>
    <label class="f">Ghi chú cho Administrator (không bắt buộc)<input id="fg-note" maxlength="120" placeholder="VD: ca sáng, quầy điều phối tầng 2"></label>
    <p class="m-err" id="fg-err" role="alert" hidden></p>
    <button class="btn pri" data-act="forgotSend">Gửi yêu cầu</button>
    <a href="#" data-act="logout" style="font-size:13px">Quay lại đăng nhập</a>`}</div></div></div>`}
// lần đăng nhập đầu (hoặc sau khi Administrator đặt lại): bắt đặt mật khẩu mới rồi mới vào hệ thống
function pgPwFirst(){const u=S.users.find(x=>x.u===S.pwUser);if(!u)return pgLogin();
  return `<div class="login">${loginArt()}
   <div class="login-form"><div class="card"><h2 style="font-size:20px">Đặt mật khẩu mới</h2>
    <p style="margin:0">Xin chào <b>${esc(u.name)}</b> (${ROLE[u.role]}${u.role==='op'&&u.floor?' · '+esc(fname(u.floor)):''}). ${u.pwWhy==='reset'?'Administrator vừa đặt lại mật khẩu của bạn.':'Đây là lần đăng nhập đầu bằng mật khẩu tạm do Administrator cấp.'} Hãy đặt mật khẩu riêng để tiếp tục.</p>
    <label class="f">Mật khẩu mới<input id="pf-new" type="password" autocomplete="new-password"></label>
    <label class="f">Nhập lại mật khẩu mới<input id="pf-new2" type="password" autocomplete="new-password"></label>
    <ul class="pwrules">${PW_RULES.map(x=>`<li>${x}</li>`).join('')}</ul>
    <p class="m-err" id="pf-err" role="alert" hidden></p>
    <button class="btn pri" data-act="pwFirstSave">Lưu và vào hệ thống</button>
    <a href="#" data-act="logout" style="font-size:13px">Quay lại đăng nhập</a></div></div></div>`}

/* ================= SỰ KIỆN ================= */
function go(r){if(!S.user)return;if(r!=='sc00'&&SCREENS[r]&&!SCREENS[r].roles.includes(S.role)){toast(`${ROLE[S.role]} không có quyền mở ${SCREENS[r].code}`);return}if(MODAL){MODAL=null;renderModal()}S.route=r;S.placing=false;if(r==='sc11'&&S.plan&&S.role==='op')gdone('plan');hooks.navigate(r);window.scrollTo(0,0)}
function signIn(u){S.role=u.role;S.user=u;if(u.role==='op'&&u.floor){S.floor=u.floor;if(S.plan&&S.plan.floor&&S.plan.floor!==u.floor)S.plan=null}if(u.role!=='op'&&S.freezeAuto){S.freezeAuto=false;S.freeze=false}u.last=hhmm(S.simT)+' hôm nay';log('Đăng nhập',u.u);go(HOME[u.role]);if(u.role==='admin'){const n=openReqs().length;if(n)toast(`${n} yêu cầu đặt lại mật khẩu đang chờ`,'','sc02')}}
function loginAs(role){const u=S.users.find(x=>x.role===role&&x.active&&!x.mustChange);if(!u){toast(`Không có tài khoản ${ROLE[role]} nào đang hoạt động`,'crit');render();return false}signIn(u);return true}
const gotRobot=id=>{const r=robot(id);if(!r)toast('Robot này đã được gỡ khỏi đội','crit');return r};
const A={
  nav:d=>go(d.r), login:d=>loginAs(d.role), jump:d=>{if(loginAs(d.role))go(d.r)},
  loginForm:()=>{const v=mv('li-u').trim().toLowerCase(),p=mv('li-p');if(!v||!p){liErr('Nhập tên đăng nhập và mật khẩu');return}const u=S.users.find(x=>x.u.toLowerCase()===v);
    if(!u||u.pw!==p){liErr('Sai tên đăng nhập hoặc mật khẩu');const e=document.getElementById('li-p');if(e){e.value='';e.focus()}return}
    if(!u.active){liErr('Tài khoản đã bị khoá. Liên hệ Administrator.');return}
    if(u.mustChange){S.pwUser=u.u;S.route='pwfirst';render();return}
    S.pwReqs.filter(r=>r.u===u.u&&r.status==='open').forEach(r=>{r.status='cancelled';r.doneT=S.simT;log('Huỷ yêu cầu đặt lại mật khẩu',`${u.u} · người dùng đã tự đăng nhập`,'Hệ thống')});signIn(u)},
  logout:()=>{closeModal();S.route='login';S.role=null;S.user=null;S.pwUser=null;S.forgot=null;render()},
  floor:d=>{S.floor=d.f;renderPage()},
  robot:d=>{const r=gotRobot(d.id);if(!r)return;S.selRobot=d.id;S.floor=r.floor;go('sc14')},
  clockToggle:()=>{S.freezeAuto=false;S.freeze=!S.freeze;render()},
  newTab:d=>{S.newTab=d.k;renderPage()},
  tplInfo:()=>openModal('tplInfo',{}),
  tpl2:()=>toast('Prototype: bản thật sẽ tải file .csv về máy. Khung xem trước này không cho tải file.'),
  tplDl:()=>toast('Prototype: bản thật tải RMMS_YeuCauGiaoHang_v3.xlsx sinh từ danh mục hiện tại. Khung xem trước này không cho tải file.'),
  nmReset:()=>{S.newM={type:'MEDICINE_DELIVERY',item:'TH-NACL',qty:'20',dest:'F2-ICU',pri:'NORMAL',dl:'',note:''};renderPage()},
  nmSave:()=>{const n=S.newM,it=itemOf(n.item),l=loc(n.dest),q=+n.qty;if(!it||!l){toast('Chọn món hàng và nơi giao','crit');return}
    if(!Number.isInteger(q)||q<1||q>QMAX){toast(`Số lượng từ 1 đến ${QMAX}`,'crit');return}if(n.dl&&toSec(n.dl)!==null&&toSec(n.dl)<=S.simT){toast('Hạn giao phải sau '+hhmm(S.simT),'crit');return}
    const id='NH-'+String(seqImp++).padStart(3,'0');const ts=createReq({dest:l.code,item:it.code,qty:q,pri:n.pri,deadline:n.dl,note:n.note},{imp:id});S.imports.push({id,file:'Tạo đơn lẻ',by:S.user.name,t:S.simT,total:1,ok:1,bad:0,gen:ts.length});
    log('Tạo nhiệm vụ',`${ts[0].req} · ${ts.map(t=>t.id).join(', ')}`);emit('info',`Operator tạo ${ts.length} nhiệm vụ (${ts[0].req}): ${it.name} × ${q} ${it.unit} → ${l.name}`);
    toast(`Đã tạo ${ts.length} nhiệm vụ (${ts[0].req}), đang ở Hàng chờ`,'draft','sc12');S.newM={...n,qty:'10',note:'',dl:''};renderPage()},
  impSample:()=>{S.imp={file:'yeu-cau-mau-khoa.xlsx',rows:SAMPLE_ROWS.map((q,i)=>mkRow(i+2,q)),warn:''};renderPage()},
  impClear:()=>{S.imp=null;renderPage()},
  openFile:d=>{const f=S.files.find(x=>x.id===d.id);if(!f||!f.arrived)return;S.newTab='imp';S.imp={file:f.name,fileRef:f.id,rows:f.rows.map((q,i)=>mkRow(i+2,q)),warn:''};gdone('file');if(S.route!=='sc10')go('sc10');else renderPage()},
  impSave:()=>{const im=S.imp;if(!im||!im.rows)return;im.rows.forEach(r=>r.err=validate(r));const ok=im.rows.filter(r=>!r.err);if(!ok.length){toast('Không còn dòng hợp lệ','crit');renderPage();return}
    const id='NH-'+String(seqImp++).padStart(3,'0');let gen=0;ok.forEach(r=>{gen+=createReq({req:r.req||null,dest:r.dest,item:r.item,qty:+r.qty,pri:r.pri,deadline:r.deadline,note:r.note},{file:im.file,imp:id}).length});
    S.imports.push({id,file:im.file,by:S.user.name,t:S.simT,total:im.rows.length,ok:ok.length,bad:im.rows.length-ok.length,gen});const f=im.fileRef&&S.files.find(x=>x.id===im.fileRef);if(f)f.opened=true;
    log('Import nhiệm vụ',`${id} · ${im.file} · ${ok.length}/${im.rows.length} dòng hợp lệ, sinh ${gen} nhiệm vụ`);emit('info',`Operator import ${im.file}: ${ok.length} dòng hợp lệ → ${gen} nhiệm vụ`);
    S.imp=null;gdone('file');gdone('import');toast(`Đã tạo ${gen} nhiệm vụ. Bấm “Lập kế hoạch” để điều phối.`,'draft','sc11');go('sc11')},
  mInfo:d=>openModal('mInfo',{id:d.id}),
  mEdit:d=>{const t=task(d.id);if(!t||!isWait(t)){toast('Nhiệm vụ đã phát lệnh, không sửa được (C4)','crit');return}openModal('mEdit',{id:d.id})},
  mCancel:d=>{const t=task(d.id);if(!t||!(isWait(t)||isFailOpen(t))){toast('Nhiệm vụ đã phát lệnh, không huỷ được (C4)','crit');return}if(t.onboard){toast('Hàng còn trên robot, chờ robot mang về điểm lấy','crit');return}openModal('mCancel',{id:d.id})},
  mSave:d=>{const t=task(d.id);if(!t||!isWait(t))return mErr('Nhiệm vụ đã phát lệnh, không sửa được (C4)');const it=itemOf(t.item),ch=[];
    if(it){const q=+mv('me-qty');if(!Number.isInteger(q)||q<1||q>it.cap)return mErr(`Số lượng từ 1 đến ${it.cap} ${it.unit} (một ngăn). Cần nhiều hơn thì tạo thêm nhiệm vụ.`);if(q!==t.qty){ch.push(`số lượng ${t.qty} → ${q}`);t.qty=q;t.kg=+(q*it.kg).toFixed(3)}}
    const pri=mv('me-pri'),dl=mv('me-dl').trim(),note=mv('me-note').trim();if(dl&&toSec(dl)===null)return mErr('Hạn giao phải có dạng HH:MM');if(dl&&dl!==(t.deadline||'')&&toSec(dl)<=S.simT)return mErr('Hạn giao đã qua');
    if(pri!==t.priority){ch.push(`ưu tiên ${PRI[t.priority]} → ${PRI[pri]}`);t.priority=pri}if(dl!==(t.deadline||'')){ch.push(`hạn ${t.deadline||'—'} → ${dl||'—'}`);t.deadline=dl}if(note!==(t.unote||'')){ch.push('ghi chú');t.unote=note}
    if(!ch.length){closeModal();toast('Không có thay đổi');return}if(it)t.note=`${it.name} × ${t.qty} ${it.unit}`+(t.unote?' · '+t.unote:'');
    log('Sửa nhiệm vụ',`${t.id} · ${ch.join(', ')}`);closeModal();if(S.plan)S.tasks.some(isPend)?draftPlan('Lập lại vì có nhiệm vụ vừa sửa'):S.plan=null;toast('Đã lưu '+t.id);renderPage()},
  mCancelOk:d=>{const t=task(d.id);if(!t||!(isWait(t)||isFailOpen(t))||t.onboard){closeModal();toast('Không huỷ được nhiệm vụ này (C4)','crit');return}const why=mv('mc-why').trim()||'Không ghi lý do';
    t.status='cancelled';t.cancelT=S.simT;t.cancelReason=why;t.awaitConfirm=false;log('Huỷ nhiệm vụ',`${t.id} · ${why}`);closeModal();
    if(S.plan&&(S.plan.waiting.includes(t.id)||S.plan.trips.some(x=>x.taskIds.includes(t.id))))S.tasks.some(isPend)?draftPlan('Lập lại vì có nhiệm vụ bị huỷ'):S.plan=null;toast('Đã huỷ '+t.id);renderPage()},
  mRedo:d=>{const t=task(d.id);if(!t||!isFailOpen(t))return;if(t.onboard){toast('Hàng còn trên robot, chờ robot mang về điểm lấy','crit');return}
    const f=(t.fails||[]).slice(-1)[0];if(f)f.redoT=S.simT;
    Object.assign(t,{status:'pending',requeued:true,deliveryFail:false,robotId:null,tripId:null,slot:null,relT:null,arrivedT:null,doneT:null,confirm:null,failReason:'',awaitConfirm:false,eta:null});if(t.priority==='NORMAL')t.priority='HIGH';
    log('Giao lại',`${t.id} → hàng chờ (RESCHEDULED)`);emit('info',`Operator đưa ${t.id} về hàng chờ để giao lại (RESCHEDULED, ưu tiên ${PRI[t.priority]})`);toast(`${t.id} đã về hàng chờ. Mở Điều phối để lập kế hoạch.`,'draft','sc11');renderPage()},
  redo:d=>A.mRedo(d),
  planClear:()=>{if(!S.plan)return;S.plan=null;log('Bỏ kế hoạch','Operator bỏ kế hoạch đề xuất, nhiệm vụ vẫn ở hàng chờ');toast('Đã bỏ kế hoạch. Nhiệm vụ vẫn ở hàng chờ.');renderPage()},
  dropTrip:d=>{const p=S.plan;if(!p)return;const t=p.trips.find(x=>x.robotId===d.id);if(!t)return;const n=t.taskIds.length;[...t.taskIds].forEach(id=>moveTask(id,null));toast(`Đã bỏ chuyến của ${d.id}, ${n} nhiệm vụ chuyển sang chờ chuyến sau`);renderPage()},
  hf:d=>{S.hf=d.k;renderPage()},
  incF:d=>{S.incF=d.k;renderPage()},
  scnGo:()=>scnRun(),
  incMis:d=>{const i=S.incidents.find(x=>x.id===d.id);if(!i||i.status!=='open')return;const r=robot(i.robotId),who=S.user?S.user.name:'Operator';
    if(d.a==='AS_FAULT'){asFault(i);render();return}
    if(d.a==='BROKER_UP'){S.robots.filter(x=>x.wasBroker).forEach(x=>{x.wasBroker=false;x.connected=true;x.lastSeen=S.simT;x.incRaised=false});closeInc(i,`${who} xác nhận MQTT broker đã chạy lại, các robot kết nối lại`);render();return}
    if(d.a==='WAIT_CONN'){i.waitConn=true;tl(i,`${who} chọn chờ robot kết nối lại`,who);toast('Robot kết nối lại thì sự cố tự đóng');renderPage();return}
    if(i.type==='NOT_RECEIVED'){if(!r||!r.await||r.await.alertId!==i.id){closeInc(i,'Robot đã rời điểm giao');renderPage();return}
      if(d.a==='WAIT_MORE'){r.stopLeft=A1_GRACE;r.await.alertId=null;r.await.extra=(r.await.extra||0)+1;closeInc(i,`${who} chọn chờ thêm 2 phút, robot đứng chờ tiếp`)}
      else{closeInc(i,`${who} cho robot đi tiếp; ngăn còn hàng ghi DELIVERY_FAILED (người nhận vắng)`);closeStop(r)}render();return}
    if(i.type==='PICKUP_SHORT'){if(!r||!r.short){closeInc(i,'Robot đã rời điểm lấy');renderPage();return}
      if(d.a==='WAIT_MORE'){r.short.until=S.simT+60;closeInc(i,`${who} chọn chờ thêm, kho xếp nốt hàng`)}
      else{closeInc(i,`${who} cho robot đi với phần đã có; ${r.short.ids.join(', ')} về hàng chờ (RESCHEDULED)`);goPartial(r,i)}render();return}},
  mkplan:()=>{draftPlan(S.aiDown?'Lập lại theo yêu cầu Operator (AI không phản hồi)':'Lập lại theo yêu cầu Operator');renderPage()},
  askRelease:()=>openModal('release'), doRelease:()=>{closeModal();const ok=release();go(ok===false?'sc11':'sc13')},
  close:()=>closeModal(), bg:(d,el,e)=>{if(e.target===el&&!(MODAL&&MODAL.k==='pwTemp'))closeModal()},
  qf:d=>{S.qFilter=d.k;renderPage()},
  selInc:d=>{S.selInc=d.id;renderPage()},
  selIncGo:d=>{S.selInc=d.id;go('sc16')},
  incAccept:d=>{const i=S.incidents.find(x=>x.id===d.id);if(!i||i.status!=='open'||phaseOf(i)!=='decide')return;const a=i.proposal.action;if(MIS_A.includes(a))return A.incMis({id:i.id,a});
    if(a==='REASSIGN'){const t=robot(i.proposal.target),sp=robot(i.robotId)&&spare(robot(i.robotId));if(!(t&&t.connected&&t.state==='idle'&&sp)){i.proposal=propose(i);tl(i,'Robot đề xuất vừa bận, policy đề xuất lại');toast('Robot đề xuất vừa bận, policy đề xuất lại');renderPage();return}}
    if(a==='HUMAN'){openModal('human',{id:i.id});return}
    resolve(i,a);render()},
  incOther:d=>{const i=S.incidents.find(x=>x.id===d.id);if(!i||i.status!=='open'||phaseOf(i)!=='decide')return;if(MIS_A.includes(d.a))return A.incMis({id:i.id,a:d.a});
    if(d.a==='HUMAN'){openModal('human',{id:i.id});return}
    if(d.a==='REASSIGN'){const sp=spare(robot(i.robotId));if(!sp){toast('Không có robot cùng loại đang rảnh','crit');return}i.proposal={action:'REASSIGN',target:sp.id}}
    else if(d.a==='REQUEUE')i.proposal={action:'REQUEUE'};
    resolve(i,d.a);render()},
  incAcceptLive:d=>A.incAccept(d),
  incFailAsk:d=>openModal('fail',{id:d.id}),
  doFail:d=>{const i=S.incidents.find(x=>x.id===d.id);if(i&&i.status==='open')resolve(i,'FAIL',document.getElementById('failR').value);closeModal();render()},
  doHuman:d=>{const i=S.incidents.find(x=>x.id===d.id);const name=mv('humanWho');closeModal();if(i&&i.status==='open'&&phaseOf(i)==='decide'&&name)resolve(i,'HUMAN',null,{name});render()},
  incHumanDone:d=>{const i=S.incidents.find(x=>x.id===d.id);if(i&&i.status==='open'&&phaseOf(i)==='human')resolve(i,'HUMAN_DONE',null,{after:d.after});render()},
  incResume:d=>{const i=S.incidents.find(x=>x.id===d.id);if(i&&i.status==='open'&&i.selfFailed){resolve(i,'RESUME');render()}},
  simObst:d=>{const r=gotRobot(d.id);if(!r)return;if(robotOpenInc(r)){toast(`${r.id} đang có sự cố mở, xử lý trước`,'crit');return}if(!r.connected||!['moving','returning'].includes(r.state)){toast('Chỉ giả lập vật cản khi robot đang di chuyển','crit');return}raiseIncident(r,'OBSTACLE',{self:d.o});renderPage()},
  simGo:()=>{const x=S.sim,r=gotRobot(x.robot);if(!r)return;
    if(x.type==='BTN_EARLY')return A.simBtn({id:r.id});if(x.type==='WRONG_SLOT')return A.simWrong({id:r.id});if(x.type==='PICKUP_SHORT')return A.simShort({id:r.id});
    if(robotOpenInc(r)){toast(`${r.id} đang có sự cố mở, xử lý trước`,'crit');return}
    if(x.type==='DISCONNECTED')return A.simDisc({id:r.id});if(x.type==='LOW_BATTERY')return A.simLow({id:r.id});if(x.type==='LOW_CRIT')return A.simLowCrit({id:r.id});if(x.type==='FAULT')return A.simFault({id:r.id});
    if(!r.connected||!['moving','returning'].includes(r.state)){toast('Tình huống này chỉ giả lập khi robot đang di chuyển','crit');return}
    if(x.type==='NO_ROUTE'){r.state='fault';r.wp=[];r.speedNow=0;raiseIncident(r,'NO_ROUTE');renderPage();return}
    raiseIncident(r,x.type,{self:x.outcome});renderPage()},
  simBtn:d=>{const r=gotRobot(d.id);if(!r)return;const a=r.await;if(!a||r.state!=='stopped'){toast('Chỉ giả lập khi robot đang chờ khoa lấy hàng','crit');return}const c=a.cells.find(x=>!x.done);if(!c){toast('Các ngăn đã trống','crit');return}
    emit('warn',`${r.id} tại ${locName(a.dept)}: có người bấm nút nhưng cảm biến ngăn ${c.slot} vẫn báo còn hàng. Robot không đi, báo ngăn còn hàng tại chỗ (A3)`);mqtt(`rmms/v1/${r.id}/state`,'← robot',{robotId:r.id,event:'BUTTON_PRESSED',slotsNotEmpty:a.cells.filter(x=>!x.done).map(x=>x.slot),action:'STAY'});renderPage()},
  simWrong:d=>{const r=gotRobot(d.id);if(!r)return;const a=r.await,tr=trip(r.tripId);if(!a||r.state!=='stopped'||!tr){toast('Chỉ giả lập khi robot đang dừng ở một khoa để giao','crit');return}
    const later=tr.stops.slice(tr.idx+1).filter(s=>s.kind==='drop').flatMap(s=>s.taskIds).map(task).filter(t=>t&&t.status==='in_progress'&&!t.misTaken);
    if(!later.length){toast('Robot không còn ngăn nào của điểm sau','crit');return}const t=later[0];t.misTaken=true;
    mqtt(`rmms/v1/${r.id}/state`,'← robot',{robotId:r.id,event:'COMPARTMENT_EMPTY',slot:t.slot,taskId:t.id,expectedNode:t.dest,actualNode:a.dept});
    raiseAlert(r,'WRONG_SLOT',{remaining:[t.id],cargo:'onboard',stopLoc:a.dept,prop:'HUMAN',why:`ngăn ${t.slot} (${t.id} của ${locName(t.dest)}) bị lấy ra ở ${locName(a.dept)}`});renderPage()},
  simShort:d=>{const r=gotRobot(d.id);if(!r)return;const tr=trip(r.tripId),st=tr&&tr.stops[tr.idx];if(!tr||!['DELIVERY','REASSIGN'].includes(tr.kind)){toast('Chọn robot đang chạy chuyến giao hàng','crit');return}
    if(st&&st.kind==='pickup'&&r.state==='stopped'){r.short={ids:[st.taskIds[st.taskIds.length-1]]};toast(`${locName(st.loc)} chưa xếp đủ hàng cho ${r.id}`)}
    else if(st&&st.kind==='pickup'){r.shortNext=true;toast(`Khi ${r.id} tới ${locName(st.loc)}, kho sẽ chưa xếp đủ hàng`)}
    else{toast('Robot đã qua điểm lấy hàng. Chọn robot vừa nhận chuyến','crit');return}renderPage()},
  simLowCrit:d=>{const r=gotRobot(d.id);if(!r)return;if(!r.tripId){A.simLow(d);return}r.battery=8;r.state='fault';r.wp=[];r.speedNow=0;const i=raiseIncident(r,'LOW_BATTERY',{asFault:true});tl(i,'Pin dưới 10%: theo đề xuất cũ coi là sự cố, xử lý như robot hỏng (B6 → B1/B2)');renderPage()},
  simDisc:d=>{const r=gotRobot(d.id);if(!r)return;r.connected=false;r.incRaised=false;log('Mất tín hiệu',`${r.id} (giả lập)`,'Hệ thống');renderPage()},
  simConn:d=>{const r=gotRobot(d.id);if(!r)return;r.connected=true;r.lastSeen=S.simT;if(r.maintPending){r.state=settle(r,'maintenance');if(r.state==='suspended')r.wasMaint=true;r.wp=[];placeHome()}else if(!r.tripId&&r.state!=='idle'&&r.state!=='suspended'){sendHome(r)}const i=S.incidents.find(x=>x.robotId===r.id&&x.status==='open'&&x.type==='DISCONNECTED'&&x.phase!=='human');if(i){i.status='resolved';i.phase='done';i.resolution='Robot kết nối lại, tiếp tục chuyến';i.by='Hệ thống';i.resolvedT=S.simT;tl(i,'Robot kết nối lại, tự đóng sự cố')}log('Kết nối lại',r.id,'Hệ thống');renderPage()},
  simFault:d=>{const r=gotRobot(d.id);if(!r)return;if(robotOpenInc(r)){toast(`${r.id} đang có sự cố mở, xử lý trước`,'crit');return}r.state='fault';r.wp=[];raiseIncident(r,'FAULT');renderPage()},
  simLow:d=>{const r=gotRobot(d.id);if(!r)return;r.battery=15;if(r.tripId){if(robotOpenInc(r)){renderPage();return}raiseAlert(r,'LOW_BATTERY',{prop:'NOTIFY',why:`pin còn 15% khi đang chạy chuyến ${r.tripId}; robot vẫn chạy nốt chuyến rồi về sạc`})}else{log('Pin thấp',`${r.id} tự về sạc (NSF-08)`,'Hệ thống');toast(`${r.id} pin 15%, không nhận chuyến, về trạm sạc`);if(['idle','maintenance'].includes(r.state)&&r.connected){r.goCharge=true;r.maintPending=false;sendHome(r)}}renderPage()},
  rCharge:d=>{const r=gotRobot(d.id);if(!r)return;if(r.suspended){toast(`${r.id} đang tạm ngưng`,'crit');return}if(r.state==='charging'){renderPage();return}r.goCharge=true;r.maintPending=false;sendHome(r);log('Gửi đi sạc',r.id);renderPage()},
  rMaint:d=>{const r=gotRobot(d.id);if(!r)return;if(r.suspended){toast(`${r.id} đang tạm ngưng`,'crit');return}r.state='maintenance';r.goCharge=false;r.chgWait=false;r.target=null;log('Gửi bảo trì',r.id);renderPage()},
  rBack:d=>{const r=gotRobot(d.id);if(!r)return;if(r.suspended){toast(`${r.id} đang tạm ngưng, Administrator kích hoạt lại trước`,'crit');return}r.state='idle';r.maintPending=false;log('Đưa về hoạt động',r.id);toast(`${r.id} sẵn sàng nhận chuyến`);renderPage()},
  schedToggle:d=>{const s=S.schedules.find(x=>x.id===d.id);if(!s)return;s.on=!s.on;log(s.on?'Bật lịch':'Tắt lịch',s.id);renderPage()},
  schedRun:d=>{const s=S.schedules.find(x=>x.id===d.id);if(!s)return;runSchedule(s,false);renderPage()},
  hist:d=>{S.histOpen=S.histOpen===d.id?null:d.id;renderPage()},
  modal:d=>{const ADMIN_K=['user','userEdit','floor','floorEdit','locEdit','robot','robotEdit','mtype','rtype','item'];
    if(ADMIN_K.includes(d.k)&&S.role!=='admin'){toast('Chỉ Administrator được thao tác này','crit');return}
    if(d.k==='sched'&&!can()){toast('Chỉ Operator được tạo lịch','crit');return}
    const dd=initModal(d.k,d);if(!dd){toast('Không tìm thấy đối tượng cần sửa','crit');return}openModal(d.k,dd)},
  /* biểu đồ, bộ lọc */
  rng:d=>{S.rng=+d.v;renderPage()},
  userQ:d=>{S.userQ=d.k;renderPage()},
  perfGo:()=>{if(S.role!=='sup')return;S.perf.floor='all';go('sc23')},
  perfF:d=>{S.perf.floor=d.k;renderPage()},
  /* người dùng */
  saveUser:()=>{const M=MODAL,edit=M.k==='userEdit',name=mv('u-name').trim(),un=mv('u-u').trim(),role=mv('u-role'),fl=mv('u-floor');
    if(!name)return mErr('Nhập họ tên');
    if(role==='admin'&&!(edit&&(S.users.find(x=>x.u===M.d.u)||{}).role==='admin'))return mErr('Hệ thống chỉ có một tài khoản Administrator cố định');
    if(edit){const u=S.users.find(x=>x.u===M.d.u);if(!u)return mErr('Tài khoản không còn tồn tại');
      if(role!==u.role){if(S.user&&S.user.u===u.u)return mErr('Không tự đổi vai trò của tài khoản đang đăng nhập');if(isLastAdmin(u)&&role!=='admin')return mErr(u.fixed?'Không đổi vai trò của tài khoản Administrator cố định':'Phải còn ít nhất một Administrator hoạt động')}
      const ch=[];if(name!==u.name)ch.push(`tên "${u.name}" → "${name}"`);if(role!==u.role)ch.push(`vai trò ${ROLE[u.role]} → ${ROLE[role]}`);if(role==='op'&&fl!==u.floor)ch.push(`tầng ${u.floor||'—'} → ${fl}`);
      if(!ch.length){closeModal();toast('Không có thay đổi');return}
      u.name=name;u.role=role;if(role==='op')u.floor=fl;else delete u.floor;log('Sửa người dùng',`${u.u} · ${ch.join(', ')}`);closeModal();toast('Đã lưu người dùng');renderPage();return}
    if(!/^[a-z0-9._-]{3,32}$/i.test(un))return mErr('Tên đăng nhập gồm 3 đến 32 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang');
    if(S.users.some(x=>x.u.toLowerCase()===un.toLowerCase()))return mErr('Tên đăng nhập đã tồn tại');
    const tp=tempPw();S.users.push({u:un,pw:tp,mustChange:true,pwWhy:'new',name,role,...(role==='op'?{floor:fl}:{}),active:true,last:'Chưa đăng nhập'});log('Thêm người dùng',`${un} · ${ROLE[role]}${role==='op'?' · '+fl:''} · cấp mật khẩu tạm`);renderPage();openModal('pwTemp',{u:un,pw:tp,why:'new'})},
  userResetAsk:d=>{const u=S.users.find(x=>x.u===d.u);if(!u)return;const bl=[];if(S.user&&S.user.u===u.u)bl.push('Đây là tài khoản bạn đang đăng nhập: dùng “Đổi mật khẩu” ở góc trên bên phải');
    openModal('confirm',{title:`Đặt lại mật khẩu của ${u.u}?`,body:`<p style="margin:0">${esc(u.name)} · ${ROLE[u.role]}. Mật khẩu hiện tại hết hiệu lực ngay. Hệ thống sinh một mật khẩu tạm mới, hiện một lần cho bạn; người dùng phải đổi mật khẩu ở lần đăng nhập tới.</p>`,blockers:bl,ok:'Đặt lại mật khẩu',act:'userResetDo',data:{u:u.u}})},
  userResetDo:d=>{const u=S.users.find(x=>x.u===d.u);if(!u){closeModal();return}if(S.user&&S.user.u===u.u){closeModal();toast('Dùng “Đổi mật khẩu” cho tài khoản của bạn','crit');return}const tp=tempPw();u.pw=tp;u.mustChange=true;u.pwWhy='reset';const rq=S.pwReqs.filter(r=>r.u===u.u&&r.status==='open');rq.forEach(r=>{r.status='done';r.by=S.user.name;r.doneT=S.simT});log('Đặt lại mật khẩu',`${u.u} · cấp mật khẩu tạm${rq.length?' · theo yêu cầu '+rq.map(r=>r.id).join(', '):''}`);render();openModal('pwTemp',{u:u.u,pw:tp,why:'reset'})},
  pwCopy:()=>{const el=document.getElementById('pw-temp');if(!el)return;const sel=()=>{const r=document.createRange();r.selectNodeContents(el);const g=window.getSelection();g.removeAllRanges();g.addRange(r);toast('Đã bôi chọn mật khẩu, bấm Ctrl+C để sao chép')};
    try{navigator.clipboard.writeText(el.textContent).then(()=>toast('Đã sao chép mật khẩu tạm'),sel)}catch(e){sel()}},
  pwOpen:()=>{if(S.user)openModal('pwChange')},
  forgotOpen:()=>{S.forgot={sent:false,u:''};S.route='forgot';render()},
  forgotSend:()=>{const raw=mv('fg-u').trim(),v=raw.toLowerCase(),note=mv('fg-note').trim().slice(0,120);if(!v){liErr('Nhập tên đăng nhập','fg-err');return}
    const u=S.users.find(x=>x.u.toLowerCase()===v&&x.active); // không tiết lộ tài khoản có tồn tại hay không: luôn hiện cùng một màn xác nhận
    if(u&&!u.fixed&&!S.pwReqs.some(r=>r.u===u.u&&r.status==='open')){S.pwReqs.push({id:'YM-'+String(seqPwReq++).padStart(3,'0'),u:u.u,t:S.simT,note,status:'open'});log('Yêu cầu đặt lại mật khẩu',u.u,'Chưa đăng nhập')}
    S.forgot={sent:true,u:raw};render()},
  pwReqReject:d=>{const r=S.pwReqs.find(x=>x.id===d.id&&x.status==='open');if(!r)return;r.status='rejected';r.by=S.user.name;r.doneT=S.simT;log('Từ chối yêu cầu đặt lại mật khẩu',r.u);toast('Đã từ chối yêu cầu');render()},
  pwSave:()=>{const u=S.user;if(!u)return;if(mv('pc-old')!==u.pw)return mErr('Mật khẩu hiện tại không đúng');const er=pwCheck(u,mv('pc-new'),mv('pc-new2'));if(er)return mErr(er);u.pw=mv('pc-new');u.mustChange=false;log('Đổi mật khẩu',u.u);closeModal();toast('Đã đổi mật khẩu')},
  pwFirstSave:()=>{const u=S.users.find(x=>x.u===S.pwUser);if(!u||!u.active){A.logout();return}const er=pwCheck(u,mv('pf-new'),mv('pf-new2'));if(er){liErr(er,'pf-err');return}u.pw=mv('pf-new');u.mustChange=false;const why=u.pwWhy;delete u.pwWhy;S.pwUser=null;log('Đổi mật khẩu',`${u.u} · ${why==='reset'?'sau khi Administrator đặt lại':'lần đăng nhập đầu'}`,u.name);signIn(u);toast('Đã đặt mật khẩu mới')},
  userToggle:d=>{const u=S.users.find(x=>x.u===d.u);if(!u)return;if(S.user&&S.user.u===u.u){toast('Không thể khoá tài khoản đang đăng nhập','crit');return}if(u.active&&isLastAdmin(u)){toast(u.fixed?'Không khoá được tài khoản Administrator cố định':'Phải còn ít nhất một Administrator hoạt động','crit');return}u.active=!u.active;log(u.active?'Mở khoá':'Khoá tài khoản',u.u);renderPage()},
  userDelAsk:d=>{const u=S.users.find(x=>x.u===d.u);if(!u)return;const bl=[];if(S.user&&S.user.u===u.u)bl.push('Đây là tài khoản bạn đang đăng nhập');if(isLastAdmin(u))bl.push(protMsg(u));const n=S.logs.filter(l=>l.who===u.name).length;
    openModal('confirm',{title:`Xoá tài khoản ${u.u}?`,body:`<p style="margin:0">${esc(u.name)} · ${ROLE[u.role]}. Tài khoản không đăng nhập được nữa và không khôi phục được.${n?` ${n} dòng nhật ký của người này vẫn được giữ.`:''}</p><p class="muted" style="margin:0">Chỉ muốn tạm dừng? Dùng “Khoá”, sau này mở lại được.</p>`,blockers:bl,ok:'Xoá tài khoản',act:'userDelDo',data:{u:u.u}})},
  userDelDo:d=>{const u=S.users.find(x=>x.u===d.u);closeModal();if(!u)return;if((S.user&&S.user.u===u.u)||isLastAdmin(u)){toast('Không thể xoá tài khoản này','crit');return}S.users=S.users.filter(x=>x!==u);S.pwReqs=S.pwReqs.filter(r=>r.u!==u.u);log('Xoá người dùng',`${u.u} · ${ROLE[u.role]}`);toast(`Đã xoá ${u.u}`);renderPage()},
  /* tầng, bản đồ */
  saveFloor:()=>{const M=MODAL,edit=M.k==='floorEdit',name=mv('fl-name').trim(),desc=mv('fl-desc').trim();
    if(!name)return mErr('Nhập tên tầng');
    if(S.floors.some(f=>f.name.toLowerCase()===name.toLowerCase()&&!(edit&&f.code===M.d.f)))return mErr('Đã có tầng trùng tên');
    if(edit){const f=S.floors.find(x=>x.code===M.d.f);if(!f)return mErr('Tầng không còn tồn tại');const old=f.name;if(old===name&&(f.desc||'')===desc){closeModal();toast('Không có thay đổi');return}f.name=name;f.desc=desc;log('Sửa tầng',`${f.code} · "${old}" → "${name}"`);closeModal();toast('Đã lưu tầng');renderPage();return}
    const code=mv('fl-code').trim().toUpperCase();
    if(!/^[A-Z0-9_-]{1,8}$/.test(code))return mErr('Mã tầng gồm 1 đến 8 ký tự: chữ, số, gạch dưới hoặc gạch ngang (VD: F4)');
    if(S.floors.some(f=>f.code===code))return mErr('Mã tầng đã tồn tại');
    const src=mv('fl-copy'),sf=S.floors.find(f=>f.code===src);S.floors.push({code,name,desc,bg:sf?sf.bg:null});
    let n=0;if(sf)S.locs.filter(l=>l.floor===src).forEach(l=>{const nc=l.code.startsWith(src+'-')?code+l.code.slice(src.length):code+'-'+l.code;if(loc(nc))return;S.locs.push({...l,code:nc,floor:code,added:false});n++});
    log('Thêm tầng',`${code} · ${name}${sf?` · sao chép ${n} vị trí từ ${src}`:''}`);closeModal();toast(`Đã thêm ${code}${n?` với ${n} vị trí`:''}`);renderPage()},
  floorDelAsk:d=>{const f=S.floors.find(x=>x.code===d.f);if(!f)return;const u=floorUse(f.code),bl=[];
    if(S.floors.length<=1)bl.push('Đây là tầng duy nhất của bệnh viện');
    if(u.robots)bl.push(`Còn ${u.robots} robot gắn với tầng này. Xoá robot trước.`);
    if(u.open)bl.push(`Còn ${u.open} nhiệm vụ chưa xong trên tầng này`);
    openModal('confirm',{title:`Xoá tầng ${f.name}?`,body:`<p style="margin:0">Sẽ xoá bản đồ tầng và ${u.locs} vị trí${u.scheds?`, cùng ${u.scheds} lịch định kỳ của tầng`:''}. Lịch sử nhiệm vụ cũ vẫn được giữ trong báo cáo.</p>`,blockers:bl,ok:'Xoá tầng',act:'floorDelDo',data:{f:f.code}})},
  floorDelDo:d=>{const f=S.floors.find(x=>x.code===d.f);closeModal();if(!f)return;const u=floorUse(f.code);if(S.floors.length<=1||u.robots||u.open){toast('Không thể xoá tầng này','crit');return}
    S.locs=S.locs.filter(l=>l.floor!==f.code);S.schedules=S.schedules.filter(s=>s.floor!==f.code);S.floors=S.floors.filter(x=>x!==f);Object.values(MTYPE).forEach(m=>{delete m.pickups[f.code]});
    const f0=S.floors[0].code;if(S.floor===f.code)S.floor=f0;if(S.manual.floor===f.code){S.manual.floor=f0;const dp=S.locs.find(l=>l.floor===f0&&l.kind==='DEPT');S.manual.dest=dp?dp.code:''}S.importRows=null;
    log('Xoá tầng',`${f.code} · ${f.name} · ${u.locs} vị trí`);toast(`Đã xoá tầng ${f.code}`);renderPage()},
  bgClear:d=>{const f=S.floors.find(x=>x.code===d.f);if(!f)return;f.bg=null;log('Gỡ ảnh nền tầng',f.code);renderPage()},
  /* vị trí */
  goLocs:d=>{S.floor=d.f;go('sc04')},
  placeToggle:()=>{S.placing=!S.placing;renderPage()},
  saveLoc:()=>{const M=MODAL,edit=M.k==='locEdit',name=mv('l-name').trim(),kind=mv('l-kind');
    if(!name)return mErr('Nhập tên vị trí');
    if(edit){const l=loc(M.d.c);if(!l)return mErr('Vị trí không còn tồn tại');
      if(S.locs.some(x=>x!==l&&x.floor===l.floor&&x.name.toLowerCase()===name.toLowerCase()))return mErr('Tầng này đã có vị trí trùng tên');
      if(kind!==l.kind){const u=locUse(l);if(u.length)return mErr(`Đang được dùng (${u.join('; ')}) nên chưa đổi loại được`)}
      let x=l.x,y=l.y;if(!l.rw){x=+mv('l-x');y=+mv('l-y');if(!(x>=0&&x<=1000&&y>=0&&y<=440))return mErr('Toạ độ phải nằm trong khung bản đồ: x từ 0 đến 1000, y từ 0 đến 440');if(Math.round(x)===Math.round(l.x)&&Math.round(y)===Math.round(l.y)){x=l.x;y=l.y}}
      const stK=kind==='CHARGER'||kind==='CLEAN_STATION',np=Math.round(+mv('l-ports')||1);
      if(stK){if(!(np>=1&&np<=8))return mErr('Số cổng sạc phải từ 1 đến 8');const busy=chargingAt(l.code).length;if(np<busy)return mErr(`Đang có ${busy} robot sạc tại đây, không giảm xuống ${np} cổng được`)}
      const ch=[];if(name!==l.name)ch.push(`tên "${l.name}" → "${name}"`);if(kind!==l.kind)ch.push(`loại ${LKIND[l.kind]} → ${LKIND[kind]}`);if(x!==l.x||y!==l.y)ch.push(`toạ độ → ${Math.round(x)}, ${Math.round(y)}`);if(stK&&np!==stPorts(l))ch.push(`số cổng sạc ${stPorts(l)} → ${np}`);
      if(!ch.length){closeModal();toast('Không có thay đổi');return}
      l.name=name;l.kind=kind;l.x=x;l.y=y;if(kind==='CHARGER'||kind==='CLEAN_STATION')l.ports=np;else delete l.ports;placeHome();log('Sửa vị trí',`${l.code} · ${ch.join(', ')}`);closeModal();toast('Đã lưu vị trí');renderPage();return}
    const code=mv('l-code').trim().toUpperCase();
    if(!/^[A-Z0-9_-]{2,24}$/.test(code))return mErr('Mã gồm 2 đến 24 ký tự: chữ, số, gạch dưới hoặc gạch ngang');
    if(loc(code))return mErr('Mã vị trí đã tồn tại');
    if(S.locs.some(x=>x.floor===S.floor&&x.name.toLowerCase()===name.toLowerCase()))return mErr('Tầng này đã có vị trí trùng tên');
    const nl={code,name,kind,floor:S.floor,x:Math.max(0,Math.min(1000,M.d.x)),y:Math.max(0,Math.min(440,M.d.y)),added:true};
    if(kind==='CHARGER'||kind==='CLEAN_STATION'){const np=Math.round(+mv('l-ports')||1);if(!(np>=1&&np<=8))return mErr('Số cổng sạc phải từ 1 đến 8');nl.ports=np}
    S.locs.push(nl);log('Thêm vị trí',`${code} · ${name}`);S.placing=false;closeModal();toast('Đã thêm vị trí');renderPage()},
  locDelAsk:d=>{const l=loc(d.c);if(!l)return;const bl=locBlockers(l),pk=locUse(l).some(x=>x.startsWith('Điểm lấy'));
    openModal('confirm',{title:`Xoá vị trí ${l.code}?`,body:`<p style="margin:0">${esc(l.name)} · ${esc(LKIND[l.kind])} · tầng ${l.floor}.</p>${pk?`<div class="note warn">Sau khi xoá, loại nhiệm vụ dùng điểm này sẽ chưa có điểm lấy hàng ở tầng ${l.floor} cho tới khi bạn đặt điểm mới.</div>`:''}`,blockers:bl,ok:'Xoá vị trí',act:'locDelDo',data:{c:l.code}})},
  locDelDo:d=>{const l=loc(d.c);closeModal();if(!l)return;if(locBlockers(l).length){toast('Vị trí đang được dùng, chưa xoá được','crit');return}
    S.locs=S.locs.filter(x=>x!==l);Object.values(MTYPE).forEach(m=>{if(m.pickups[l.floor]===l.code)delete m.pickups[l.floor]});log('Xoá vị trí',`${l.code} · ${l.name}`);toast(`Đã xoá ${l.code}`);renderPage()},
  /* robot */
  robotSusp:d=>{if(!gotRobot(d.id))return;suspendRobot(d.id);renderPage()},
  robotResume:d=>{if(!gotRobot(d.id))return;resumeRobot(d.id);renderPage()},
  robotDelAsk:d=>{const r=gotRobot(d.id);if(!r)return;const s=robotStats(r),bl=robotBlockers(r);
    openModal('confirm',{title:`Xoá robot ${r.id}?`,body:`<p style="margin:0">${esc(RTYPE[r.type].name)} · ${r.floor}. Hôm nay robot đã làm ${s.done} nhiệm vụ.</p><p class="muted" style="margin:0">Robot bị gỡ khỏi đội và khỏi bản đồ. Lịch sử nhiệm vụ, chuyến và sự cố vẫn được giữ trong hàng đợi, báo cáo và nhật ký. Chỉ cần nghỉ tạm thì chọn “Tạm ngưng”, sau này kích hoạt lại được.</p>`,blockers:bl,ok:'Xoá robot',act:'robotDelDo',data:{id:r.id}})},
  robotDelDo:d=>{closeModal();retireRobot(d.id);render()},
  saveRobot:()=>{const M=MODAL,edit=M.k==='robotEdit',f=readRobotForm();
    if(edit){const r=robot(M.d.id);if(!r)return mErr('Robot không còn trong đội');
      const fresh=robotFresh(r),type=fresh?f.type:r.type,floor=fresh?f.floor:r.floor,h=loc(f.home);
      if(!h||h.floor!==floor||h.kind!==RTYPE[type].homeKind)return mErr(`Chọn điểm “${RTYPE[type].homeLabel}” của tầng ${floor}`);
      const ch=[];if(f.note!==(r.note||''))ch.push('ghi chú');if(h.code!==r.home)ch.push(`trạm ${locName(r.home)} → ${h.name}`);if(type!==r.type)ch.push(`loại → ${type}`);if(floor!==r.floor)ch.push(`tầng → ${floor}`);
      if(!ch.length){closeModal();toast('Không có thay đổi');return}
      r.note=f.note;r.home=h.code;r.type=type;r.floor=floor;r.slots=RTYPE[type].slots;placeHome();log('Sửa robot',`${r.id} · ${ch.join(', ')}`);closeModal();toast(`Đã lưu ${r.id}`);renderPage();return}
    const id=f.id.trim().toUpperCase();
    if(!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(id))return mErr('Mã robot gồm 2 đến 20 ký tự: chữ, số, gạch ngang (VD: MED-04)');
    if(robotIdTaken(id))return mErr(S.retired.some(x=>x.id===id)?'Mã này thuộc một robot đã xoá. Dùng mã khác để lịch sử không bị lẫn.':'Mã robot đã tồn tại');
    const h=loc(f.home);if(!h||h.floor!==f.floor||h.kind!==RTYPE[f.type].homeKind)return mErr(`Chọn điểm “${RTYPE[f.type].homeLabel}” của tầng ${f.floor}`);
    addRobot(id,f.type,f.floor,h.code,100,f.note);const r=robot(id);r.state='waiting';r.added=true;placeHome();log('Đăng ký robot',`${id} · ${f.type} · ${f.floor}`);closeModal();toast(`Đã đăng ký ${id}, đang chờ kết nối`);renderPage();
    setTimeout(()=>{const x=robot(id);if(!x||x.state!=='waiting')return;x.state=settle(x,'idle');placeHome();log('Robot kết nối',`${id} gửi trạng thái đầu tiên`,'Hệ thống');toast(`${id} đã kết nối, Sẵn sàng`);if(S.route==='sc05'||S.route==='sc23')renderPage()},2500)},
  /* loại nhiệm vụ, loại robot, cấu hình */
  mtypeToggle:d=>{const m=MTYPE[d.id];if(!m)return;
    if(m.enabled){const n=S.tasks.filter(t=>t.type===d.id&&t.status!=='completed'&&t.status!=='failed').length;if(n){toast(`Chưa tắt được “${m.name}”: còn ${n} nhiệm vụ chưa xong`,'crit');return}
      const ns=S.schedules.filter(s=>s.type===d.id).length;m.enabled=false;log('Tắt loại nhiệm vụ',m.name+(ns?` · ${ns} lịch định kỳ sẽ không chạy`:''));toast(`Đã tắt “${m.name}”${ns?`, ${ns} lịch định kỳ sẽ không chạy`:''}`)}
    else{m.enabled=true;log('Bật loại nhiệm vụ',m.name);toast(`Đã bật “${m.name}”`)}renderPage()},
  saveMtype:()=>{const k=MODAL.d.id,m=MTYPE[k];if(!m)return mErr('Loại nhiệm vụ không còn tồn tại');
    const name=mv('mt-name').trim(),rt=mv('mt-robot'),desc=mv('mt-desc').trim();
    if(!name)return mErr('Nhập tên loại nhiệm vụ');
    if(Object.entries(MTYPE).some(([x,v])=>x!==k&&v.name.toLowerCase()===name.toLowerCase()))return mErr('Đã có loại nhiệm vụ trùng tên');
    if(!RTYPE[rt])return mErr('Chọn loại robot thực hiện');
    const open=S.tasks.filter(t=>t.type===k&&t.status!=='completed'&&t.status!=='failed').length;
    if(rt!==m.robot&&open)return mErr(`Đang có ${open} nhiệm vụ chưa xong, chưa đổi được loại robot thực hiện`);
    const ch=[];if(name!==m.name)ch.push(`tên "${m.name}" → "${name}"`);if(rt!==m.robot)ch.push(`robot ${m.robot} → ${rt}`);if(desc!==(m.desc||''))ch.push('mô tả');
    const pk={};if(m.mode==='BATCH'){for(const f of S.floors){const v=mv('mt-pk-'+f.code);if(v){const l=loc(v);if(!l||l.floor!==f.code)return mErr('Điểm lấy phải nằm trên đúng tầng');pk[f.code]=v}}
      if(JSON.stringify(pk)!==JSON.stringify(m.pickups))ch.push('điểm lấy hàng')}
    let to=m.confirmTimeout;
    if(m.mode==='BATCH'){to=Math.round(+mv('mt-to'));if(!(to>=30&&to<=1800))return mErr('Thời gian chờ khoa lấy hàng phải từ 30 đến 1800 giây');if(to!==m.confirmTimeout)ch.push(`thời gian chờ ${m.confirmTimeout} → ${to} s`);
      if(rt!==m.robot){const nr=RTYPE[rt];if(!nr.slots)return mErr(`${nr.name} không có ngăn chứa hàng`);const bad=S.items.find(i=>i.type===k&&i.cap*i.kg>nr.slotKg+1e-9);if(bad)return mErr(`${bad.name} cần ${fkg(bad.cap*bad.kg)} mỗi ngăn, vượt ${nr.slotKg} kg mỗi ngăn của ${nr.name}`)}}
    if(!ch.length){closeModal();toast('Không có thay đổi');return}
    if(m.mode==='BATCH')m.confirmTimeout=to;
    m.name=name;m.robot=rt;m.desc=desc;if(m.mode==='BATCH')m.pickups=pk;log('Sửa loại nhiệm vụ',`${k} · ${ch.join(', ')}`);closeModal();toast('Đã lưu loại nhiệm vụ');renderPage()},
  saveItem:()=>{const i=S.items.find(x=>x.code===MODAL.d.id);if(!i)return mErr('Mặt hàng không còn tồn tại');const rt=RTYPE[MTYPE[i.type].robot];
    const name=mv('it-name').trim(),unit=mv('it-unit').trim(),kg=+mv('it-kg'),cap=+mv('it-cap'),pack=mv('it-pack').trim(),lim=mv('it-lim').trim();
    if(!name)return mErr('Nhập tên mặt hàng');if(!unit)return mErr('Nhập đơn vị tính');
    if(S.items.some(x=>x!==i&&x.name.toLowerCase()===name.toLowerCase()))return mErr('Đã có mặt hàng trùng tên');
    if(!(kg>0&&kg<=30))return mErr('Khối lượng một đơn vị phải lớn hơn 0 và không quá 30 kg');
    if(!Number.isInteger(cap)||cap<1||cap>500)return mErr('Số lượng tối đa mỗi ngăn là số nguyên từ 1 đến 500');
    if(cap*kg>rt.slotKg+1e-9)return mErr(`${cap} ${unit} × ${fkg(kg)} = ${fkg(cap*kg)}, vượt ${rt.slotKg} kg mỗi ngăn của ${rt.name}. Giảm tối đa mỗi ngăn xuống ${Math.floor(rt.slotKg/kg+1e-9)}.`);
    const ch=[];if(name!==i.name)ch.push(`tên → "${name}"`);if(unit!==i.unit)ch.push(`đơn vị → ${unit}`);if(kg!==i.kg)ch.push(`khối lượng ${i.kg} → ${kg} kg`);if(cap!==i.cap)ch.push(`tối đa mỗi ngăn ${i.cap} → ${cap}`);if(pack!==i.pack)ch.push('quy cách');if(lim!==i.lim)ch.push('giới hạn');
    if(!ch.length){closeModal();toast('Không có thay đổi');return}
    Object.assign(i,{name,unit,kg,cap,pack,lim});log('Sửa mặt hàng',`${i.code} · ${ch.join(', ')}`);closeModal();toast('Đã lưu mặt hàng');renderPage()},
  saveRtype:()=>{const k=MODAL.d.id,t=RTYPE[k];if(!t)return mErr('Loại robot không còn tồn tại');
    const name=mv('rt-name').trim(),home=mv('rt-home').trim(),desc=mv('rt-desc').trim();
    if(!name)return mErr('Nhập tên loại robot');if(!home)return mErr('Nhập tên nơi robot về nghỉ và sạc');
    if(Object.entries(RTYPE).some(([x,v])=>x!==k&&v.name.toLowerCase()===name.toLowerCase()))return mErr('Đã có loại robot trùng tên');
    const speed=+mv('rt-speed');if(!(speed>=0.1&&speed<=3))return mErr('Tốc độ phải từ 0,1 đến 3 m/s');
    let slots=t.slots;if(t.slots){slots=+mv('rt-slots');if(!Number.isInteger(slots)||slots<1||slots>12)return mErr('Số ngăn phải là số nguyên từ 1 đến 12')}
    if(slots<t.slots){
      const over=S.robots.filter(r=>r.type===k&&r.tripId).map(r=>{const tr=trip(r.tripId);return tr?[r.id,(tr.stops.find(s=>s.kind==='pickup')||{taskIds:[]}).taskIds.length]:null}).filter(x=>x&&x[1]>slots);
      if(over.length)return mErr(`${over[0][0]} đang chở hàng ở ${over[0][1]} ngăn, lớn hơn ${slots} ngăn. Đợi chuyến xong rồi giảm.`);
      if(S.plan&&S.plan.trips.some(p=>{const r=robot(p.robotId);return r&&r.type===k&&p.taskIds.length>slots}))return mErr('Kế hoạch đang chờ phát lệnh có chuyến vượt số ngăn mới. Phát lệnh hoặc lập lại kế hoạch trước.')}
    const pl=+mv('rt-pl');if(!(pl>=1&&pl<=200))return mErr('Tải trọng phải từ 1 đến 200');
    let skg=t.slotKg||0;if(t.slots){skg=+mv('rt-skg');if(!(skg>=0.5&&skg<=50))return mErr('Tải mỗi ngăn phải từ 0,5 đến 50 kg');
      if(slots*skg>pl)return mErr(`${slots} ngăn × ${skg} kg = ${slots*skg} kg, vượt tải trọng ${pl} kg. Tăng tải trọng, giảm số ngăn hoặc giảm tải mỗi ngăn.`);
      const bad=S.items.find(i=>MTYPE[i.type]&&MTYPE[i.type].robot===k&&i.cap*i.kg>skg+1e-9);if(bad)return mErr(`${bad.name}: ${bad.cap} ${bad.unit} × ${fkg(bad.kg)} = ${fkg(bad.cap*bad.kg)}, vượt ${skg} kg mỗi ngăn. Giảm sức chứa của mặt hàng trước.`)}
    const ch=[];if(pl!==t.payload)ch.push(`tải trọng ${t.payload} → ${pl}`);if(skg!==(t.slotKg||0))ch.push(`tải mỗi ngăn ${t.slotKg} → ${skg} kg`);if(name!==t.name)ch.push(`tên "${t.name}" → "${name}"`);if(slots!==t.slots)ch.push(`số ngăn ${t.slots} → ${slots}`);if(speed!==t.speed)ch.push(`tốc độ ${t.speed} → ${speed} m/s`);if(home!==t.homeLabel)ch.push('nơi nghỉ');if(desc!==(t.desc||''))ch.push('mô tả');
    if(!ch.length){closeModal();toast('Không có thay đổi');return}
    t.name=name;t.slots=slots;t.speed=speed;t.payload=pl;if(t.slots)t.slotKg=skg;t.homeLabel=home;t.desc=desc;S.robots.forEach(r=>{if(r.type===k)r.slots=slots});log('Sửa loại robot',`${k} · ${ch.join(', ')}`);closeModal();toast('Đã lưu loại robot');renderPage()},
  saveCfg:()=>{const g=id=>+document.getElementById(id).value,c=S.config;
    const nv={stopProd:g('c-stopProd'),lowBat:g('c-lowBat'),schedWait:g('c-schedWait'),timeout:g('c-timeout')};
    const RG={stopProd:[5,600,'Thời gian dừng khi vận hành'],lowBat:[5,60,'Ngưỡng pin thấp'],schedWait:[1,120,'Thời gian chờ của lịch'],timeout:[2,120,'Thời gian mất kết nối']};
    for(const k in nv){const [a,b,n]=RG[k];if(!Number.isInteger(nv[k])||nv[k]<a||nv[k]>b){toast(`${n} phải là số nguyên từ ${a} đến ${b}`,'crit');return}}
    const lv={};Object.keys(PRI).forEach(k=>lv[k]=g('c-lv-'+k));
    if(Object.values(lv).some(v=>!Number.isInteger(v)||v<0||v>200)){toast('Điểm mức ưu tiên phải là số nguyên từ 0 đến 200','crit');return}
    if(!(lv.NORMAL<lv.HIGH&&lv.HIGH<lv.URGENT)){toast('Điểm phải tăng dần: Thường < Cao < Khẩn','crit');return}
    const w={};Object.keys(PRI).forEach(k=>w[k]=g('c-w-'+k));const beta=+document.getElementById('c-beta').value;
    if(Object.values(w).some(v=>!Number.isInteger(v)||v<1||v>50)){toast('Trọng số AI phải là số nguyên từ 1 đến 50','crit');return}
    if(!(w.NORMAL<=w.HIGH&&w.HIGH<=w.URGENT)){toast('Trọng số AI phải không giảm: Thường ≤ Cao ≤ Khẩn','crit');return}
    if(!(beta>=0&&beta<=1)){toast('β phải từ 0 đến 1','crit');return}
    const LB={stopProd:'dừng vận hành',lowBat:'pin thấp',schedWait:'chờ lịch',timeout:'mất kết nối'},ch=[];
    for(const k in nv)if(nv[k]!==c[k])ch.push(`${LB[k]} ${c[k]} → ${nv[k]}`);
    Object.keys(PRI).forEach(k=>{if(lv[k]!==c.levels[k])ch.push(`mức ${PRI[k]} ${c.levels[k]} → ${lv[k]}`);if(w[k]!==c.w[k])ch.push(`trọng số AI ${PRI[k]} ${c.w[k]} → ${w[k]}`)});if(beta!==c.beta)ch.push(`β ${c.beta} → ${beta}`);
    if(!ch.length){toast('Không có thay đổi để lưu');return}
    Object.assign(c,nv);Object.assign(c.levels,lv);Object.assign(c.w,w);c.beta=beta;log('Sửa cấu hình',ch.join('; '));toast('Đã lưu cấu hình');renderPage()},
  saveSched:()=>{const type=mv('s-type'),floor=mv('s-floor'),time=mv('s-time');
    if(!schedTypes().includes(type))return mErr('Chọn loại nhiệm vụ chạy theo lịch');if(!S.floors.find(f=>f.code===floor))return mErr('Chọn tầng');if(toSec(time)===null)return mErr('Chọn giờ chạy');
    let n=S.schedules.length+1;while(S.schedules.some(s=>s.id==='LD-0'+n))n++;const id='LD-0'+n;
    S.schedules.push({id,type,floor,time,rec:mv('s-rec'),on:true,last:'—'});log('Tạo lịch',`${id} · ${MTYPE[type].name} ${floor} · ${time}`);closeModal();
    if(!S.robots.some(r=>r.floor===floor&&r.type===MTYPE[type].robot))toast(`Tầng ${floor} chưa có robot ${RTYPE[MTYPE[type].robot].name.toLowerCase()}, lịch sẽ chờ`,'crit');renderPage()},
};
// chỉ đúng vai trò mới thao tác được (giao diện đã ẩn nút, đây là chốt chặn thứ hai)
['scnGo','redo','nmSave','impSave','openFile','impSample','mEdit','mSave','mCancel','mCancelOk','mRedo','planClear','dropTrip','incMis','incAcceptLive','schedToggle','schedRun','incAccept','incOther','incFailAsk','doFail','doHuman','incHumanDone','incResume','simObst','simGo','rCharge','rMaint','rBack','simDisc','simConn','simFault','simLow','createBatch','mkplan','askRelease','doRelease','addRow','saveSched','openFile'].forEach(k=>{const f=A[k];A[k]=(d,el,e)=>{if(!can()){toast('Chỉ Operator được thao tác này. Supervisor chỉ xem (BR-30).','crit');return}return f(d,el,e)}});
['saveUser','userToggle','userDelAsk','userDelDo','userResetAsk','userResetDo','pwReqReject','saveFloor','floorDelAsk','floorDelDo','bgClear','saveLoc','locDelAsk','locDelDo','saveRobot','robotSusp','robotResume','robotDelAsk','robotDelDo','saveMtype','mtypeToggle','saveRtype','saveItem','saveCfg','placeToggle'].forEach(k=>{const f=A[k];A[k]=(d,el,e)=>{if(S.role!=='admin'){toast('Chỉ Administrator được thao tác này','crit');return}return f(d,el,e)}});
function aiDownIncident(){if(S.incidents.some(i=>i.type==='AI_DOWN'&&i.status==='open'))return;S.incidents.push({id:'SC-'+String(seqInc++).padStart(3,'0'),robotId:'—',type:'AI_DOWN',time:S.simT,status:'open',remaining:[],proposal:{action:'NOTIFY'}});log('Sự cố','AI dispatcher không phản hồi → dùng thuật toán dự phòng','Hệ thống')}
const CHG={
  manual:()=>{const m=S.manual;const nf=mv('m-floor');m.item=mv('m-item');m.qty=mv('m-qty');m.pri=mv('m-pri');m.deadline=mv('m-deadline');m.note=mv('m-note');
    if(nf!==m.floor){m.floor=nf;const dp=S.locs.find(l=>l.floor===nf&&l.kind==='DEPT');m.dest=dp?dp.code:''}else m.dest=mv('m-dest');
    const ae=document.activeElement,id=ae&&ae.id,pos=ae&&ae.selectionStart;renderPage();if(id){const e=document.getElementById(id);if(e){e.focus();try{if(pos!=null&&e.setSelectionRange)e.setSelectionRange(pos,pos)}catch(_){}}}},
  newM:()=>{const n=S.newM;const nt=mv('nm-type');if(nt!==n.type){n.type=nt;n.item='';n.dest=''}else{n.item=mv('nm-item');n.dest=mv('nm-dest')}n.qty=mv('nm-qty');n.pri=mv('nm-pri');n.dl=mv('nm-dl');n.note=mv('nm-note');
    const ae=document.activeElement,id=ae&&ae.id,pos=ae&&ae.selectionStart;renderPage();if(id){const e=document.getElementById(id);if(e){e.focus();try{if(pos!=null&&e.setSelectionRange)e.setSelectionRange(pos,pos)}catch(_){}}}},
  setPri:(d,el)=>{if(!S.plan||!task(d.id))return;setPriority(d.id,el.value);toast('Đã đổi ưu tiên, AI tính lại thứ tự trong chuyến');renderPage()},
  moveTask:(d,el)=>{if(!S.plan||!el.value)return;const r=moveTask(d.id,el.value==='__wait'?null:el.value);if(r.error)toast(r.error,'crit');renderPage()},
  graph:(d,el)=>{S.showGraph=el.checked;renderPage()},
  mqttState:(d,el)=>{S.mqttState=el.checked;renderPage()},
  guide:(d,el)=>{S.guideOn=el.checked;render()},
  role:(d,el)=>{if(!loginAs(el.value))el.value=S.role||'op'},
  speed:(d,el)=>{S.speed=+el.value},
  codes:(d,el)=>{S.showCodes=el.checked;renderPage()},
  opUser:(d,el)=>{const u=S.users.find(x=>x.u===el.value&&x.active&&!x.mustChange);if(u)signIn(u)},
  simSel:()=>{const n=mv('sim-scn');const r=document.getElementById('sim-robot');S.sim.robot=n!==S.sim.scn?'':(r?r.value:'');S.sim.scn=n;renderPage()},
  aiDown:(d,el)=>{S.aiDown=el.checked;toast(el.checked?'Giả lập: AI dispatcher không phản hồi. Lần lập kế hoạch sau dùng thuật toán dự phòng':'AI dispatcher hoạt động lại')},
  robotForm:(d,el)=>{const M=MODAL;if(!M)return;const f=readRobotForm(),old=M.d;let id=f.id,auto=old.auto;
    if(M.k==='robot'&&f.type!==old.type){const na=nextRobotId(f.type);if(f.id.trim().toUpperCase()===old.auto)id=na;auto=na}
    openModal(M.k,{...old,id,type:f.type,floor:f.floor,home:f.home,note:f.note,auto},true);MODAL.focus=el.id;renderModal()},
  simMiss:(d,el)=>{S.simMiss=el.checked;toast(el.checked?'Giả lập: khoảng 1/7 đơn khoa không lấy hàng, hết giờ sẽ giao không thành công':'Giả lập: khoa luôn lấy hàng sau 15 đến 70 giây')},
  logQ:(d,el)=>{S.logQ={who:mv('lg-who')||'all',act:mv('lg-act')||'all',q:mv('lg-q').trim()};renderPage();if(el.id==='lg-q'){const i=document.getElementById('lg-q');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}}},
};
document.addEventListener('click',e=>{
  const svg=e.target.closest('svg[data-place]');
  if(svg&&S.placing&&!e.target.closest('[data-act]')){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());openModal('loc',{x:q.x,y:q.y});return}
  const t=e.target.closest('[data-act]');if(!t)return;if(t.tagName==='A')e.preventDefault();const f=A[t.dataset.act];if(f)f(t.dataset,t,e)});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='xlsIn'&&t.files[0]){readXlsx(t.files[0]);t.value='';return}
  if(t.dataset.floor&&t.files&&t.files[0]){const file=t.files[0],f=S.floors.find(x=>x.code===t.dataset.floor);if(!f||S.role!=='admin')return;
    if(!/^image\//.test(file.type)){toast('Chỉ nhận file ảnh (PNG, JPG, SVG)','crit');t.value='';return}
    if(file.size>2*1024*1024){toast('Ảnh lớn hơn 2 MB. Hãy giảm kích thước rồi tải lại.','crit');t.value='';return}
    const rd=new FileReader();rd.onload=()=>{f.bg=rd.result;log('Tải bản đồ',f.code);toast(`Đã cập nhật ảnh nền ${f.code}`);renderPage()};rd.readAsDataURL(file);return}
  const c=t.dataset.chg;if(c&&CHG[c])CHG[c](t.dataset,t)});
document.addEventListener('dragover',e=>{const z=e.target.closest&&e.target.closest('#dropzone');if(z){e.preventDefault();z.classList.add('on')}});
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('#dropzone');if(z)z.classList.remove('on')});
document.addEventListener('drop',e=>{const z=e.target.closest&&e.target.closest('#dropzone');if(!z)return;e.preventDefault();z.classList.remove('on');if(!can()){toast('Chỉ Operator được import','crit');return}const f=e.dataTransfer.files[0];if(f)readXlsx(f)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(MODAL&&MODAL.k!=='pwTemp')closeModal();tipHide()}
  if(e.key==='Enter'&&e.target&&e.target.id){const id=e.target.id;if(id==='li-u'||id==='li-p'){e.preventDefault();A.loginForm()}else if(id==='fg-u'||id==='fg-note'){e.preventDefault();A.forgotSend()}else if(id==='pf-new'||id==='pf-new2'){e.preventDefault();A.pwFirstSave()}else if(id==='pc-old'||id==='pc-new'||id==='pc-new2'){e.preventDefault();A.pwSave()}}});
// tooltip của biểu đồ: di chuột, bàn phím, chạm
let tipEl=null;
document.addEventListener('mouseover',e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(el===tipEl)return;if(el){tipShow(el,e.clientX,e.clientY);tipEl=el}else tipHide()});
document.addEventListener('mousemove',e=>{if(tipEl)tipMove(e.clientX,e.clientY)});
document.addEventListener('focusin',e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(el){const b=el.getBoundingClientRect();tipShow(el,b.left+b.width/2,b.top);tipEl=el}});
document.addEventListener('focusout',e=>{if(e.target.closest&&e.target.closest('[data-tip]'))tipHide()});
document.documentElement.addEventListener('mouseleave',()=>tipHide());
addEventListener('scroll',()=>{if(tipEl)tipHide()},{passive:true});

/* ================= VÒNG LẶP MÔ PHỎNG ================= */
let acc=0,lastNav='';
const SLOW=['sc20','sc21','sc23'];
const busyEl=()=>{const a=document.activeElement;return !!a&&a!==document.body&&((a.matches&&a.matches('select,input,textarea'))||(a.closest&&a.closest('.chart,.hb')))};
function legacyTick(){
  acc++;if(!document.getElementById('page'))return;
  if(S.hold&&Date.now()-(S.holdT||0)>8000)tipHide();
  if(acc%3===0&&!mouseDown&&LIVE.includes(S.route)&&!MODAL&&!S.hold&&acc%(SLOW.includes(S.route)?20:12)===0&&!busyEl())renderLiveSide();
  const open=S.incidents.filter(i=>i.status==='open').length+'|'+S.robots.filter(r=>r.await&&r.state==='stopped').length;
  if(open!==lastNav){lastNav=open;if(S.route==='sc16'&&!MODAL&&!S.hold&&!busyEl())renderPage()}
}
function renderLiveSide(){const sc=window.scrollY;renderPage();window.scrollTo(0,sc)}

// tạo sẵn vài robot đang chạy để bản đồ không đứng yên lúc mở
(function warm(){
  S.tasks.push({id:'NV-0110',batchId:'L-003',type:'MEDICINE_DELIVERY',floor:'F3',dest:'F3-ORTHO',priority:'HIGH',deadline:'09:50',note:'Paracetamol 500 mg × 30 hộp · Giảm đau sau mổ',item:'TH-PARA',qty:30,unit:'hộp',kg:3,slot:1,req:'YC-0030',part:1,parts:1,status:'assigned',createdT:S.simT-120,relT:S.simT,robotId:'MED-03',requeued:false});
  const id=nextTrip();S.trips.push({id,robotId:'MED-03',kind:'DELIVERY',stops:[{loc:'F3-PHARM',kind:'pickup',taskIds:['NV-0110'],done:false},{loc:'F3-ORTHO',kind:'drop',taskIds:['NV-0110'],done:false}],idx:0,status:'active',batchId:'L-003',start:S.simT});
  const r=robot('MED-03');r.tripId=id;task('NV-0110').tripId=id;startLeg(r);
  S.batches.push({id:'L-003',time:S.simT,by:'Trần Thị Mai',tasks:1,trips:1,source:'AI',adjust:0,aiDist:126,simpleDist:126,result:'Đang chạy',tripIds:[id]});
  runSchedule(S.schedules.find(s=>s.id==='LD-03'),true);
  // file bệnh viện gửi tới Operator (ngoài hệ thống). dl = số phút sau giờ file tới
  const T0=S.simT,HF=[
   {at:T0,from:'Khoa Dược & Kho vật tư',name:'yeu-cau-dot-9h12.xlsx',rows:[
    ['YC-0031','F2-ICU','TH-NORA',30,'URGENT',4,'Thuốc vận mạch'],['YC-0032','F2-SURG','TH-CEFT',40,'HIGH',5,'Kháng sinh trước mổ'],
    ['YC-0033','F2-CARD','TH-PARA',20,'HIGH',2,'Đơn thuốc mới giường 12'],['YC-0034','F2-WARD-B','TH-INSU',30,'HIGH',6,'Insulin trước ăn'],
    ['YC-0035','F2-RESP','TH-SALB',15,'NORMAL',6,'Thuốc khí dung'],['YC-0036','F2-PEDS','TH-PARA',45,'NORMAL',7,'Hạ sốt'],
    ['YC-0037','F2-ICU','TH-NACL',12,'NORMAL',6,'Dịch truyền'],['YC-0038','F2-WARD-A','TH-AMOX',20,'NORMAL',null,'Theo y lệnh'],
    ['YC-0032','F2-SURG','VT-TBANG',25,'HIGH',5,'Thay băng sau mổ'],['YC-0038','F2-WARD-A','VT-GAC',60,'NORMAL',9,''],
    ['YC-0036','F2-PEDS','VT-GANG-S',10,'NORMAL',null,''],['YC-0031','F2-ICU','VT-GANG-M',12,'NORMAL',6,''],
    ['YC-0039','F2-WARD-Z','TH-PARA',10,'NORMAL',null,'Gõ sai mã khoa'],['YC-0040','F2-CARD','MAY-THO',1,'URGENT',null,'Máy thở (thiết bị lớn)']]},
   {at:T0+7*60,from:'Phòng lấy mẫu',name:'mau-xet-nghiem-9h19.xlsx',rows:[
    ['YC-0041','F2-LAB','XN-KHIMAU',2,'URGENT',8,'Khí máu ICU'],['YC-0042','F2-LAB','XN-MAU',55,'HIGH',20,'Mẫu sinh hoá các khoa']]},
   {at:T0+14*60,from:'Khoa Dược & Kho vật tư',name:'yeu-cau-tang-3.xlsx',rows:[
    ['YC-0043','F3-SURG-A','TH-CEFT',20,'URGENT',9,'Kháng sinh dự phòng'],['YC-0044','F3-OBS','TH-NACL',10,'HIGH',12,'Dịch truyền'],
    ['YC-0045','F3-ENT','TH-SALB',6,'NORMAL',null,''],['YC-0046','F3-RECOV','TH-PARA',30,'HIGH',14,'Giảm đau sau mổ'],
    ['YC-0047','F3-OR','VT-TBANG',12,'HIGH',18,'Bộ dụng cụ phẫu thuật']]}];
  HF.forEach((f,i)=>S.files.push({id:'FILE-'+(i+1),at:f.at,from:f.from,name:f.name,arrived:f.at<=S.simT,opened:false,
    rows:f.rows.map(q=>[q[0],q[1],q[2],q[3],q[4],q[5]==null?'':hhmm(f.at+q[5]*60),q[6]])}));
  document.getElementById('toasts').innerHTML='';
})();

const nextImportId = () => 'NH-' + String(seqImp++).padStart(3, '0')
const nextPwReqId = () => 'YM-' + String(seqPwReq++).padStart(3, '0')
const isModalOpen = () => !!MODAL

export { A as sim, A, decodeHtml, hooks, CORR_Y, ROLE, RTYPE, MTYPE, ITEMS0, QMAX, itemOf, splitQty, tKg, fkg, tItem, MORDER, LKIND, ROOM_KINDS, POINT_KINDS, batchTypes, schedTypes, PRI, room, pt, LOCS, PORTS, loc, isStation, stPorts, chargingAt, enRouteTo, stFree, stOkFor, stationFor, S, seqTask, seqTrip, seqInc, seqBatch, seqReq, seqImp, nextTrip, newStat, addRobot, DAY0, seedStat, esc, hhmm, hhmmss, toSec, robot, task, trip, can, log, toast, rtChip, priChip, locName, batBar, RSTATE, rsChip, TSTATE, tsChip, INC, SEV, INC_SEV, fnum, pctS, minS, durS, fmtK, rname, rlink, PERF_W, GOAL, dlSec, isLate, mkScore, rating, ratingChip, robotStats, fleetStats, todayStats, LATE_CAUSE, LATE_HINT, LC_ORDER, lateCause, lateSec, deptLabel, SYS, mini, DOW, rnd, hashS, pickW, split, OP_SPEED, INC_SECS, histDay, liveDay, rangeDays, incStats, repAgg, tipJ, niceScale, barP, xLabels, yGrid, colChart, lineChart, spark, hBars, chLegend, chartCard, tipShow, tipMove, tipHide, kpi, placeHome, sameRoom, pathPts, pathLen, routeLen, pickupOf, PK_LABEL, scoreParts, score, GC, gReset, graphOf, gSP, gd, spd, spdT, STOP, GRACE, NEXT_ROUND, wOf, dn, pk, tt, isPend, slotsOf, AVC, remLen, availAt, availC, runTrip, scoreOf, better, perms, bestSeq, evaluate, fits, optimize, baselineAssign, fallbackAssign, reasonFor, compose, buildPlan, draftPlan, currentAssign, replanManual, moveTask, setPriority, emit, mqtt, STEPS, guideInner, renderGuide, gdone, autoDraft, tickOps, dueChip, stopPoint, startLeg, release, mkStops, simTake, slotTxt, arrive, cellTaken, closeStop, stopDone, sendHome, settle, schedRobot, accState, tick, robotOpenInc, robotRunning, suspendRobot, resumeRobot, robotBlockers, retireRobot, SELF_TYPES, SELF_STEPS, SELF_SEC, SELF_MAX, DBRS, tl, cargoOf, spare, raiseIncident, selfTick, propose, robotAfter, resolve, A1_GRACE, DEPART_X, MIS_T, SYS_T, catOf, CAT, DOCST, docOf, docChip, DOC_NOTE, actLabel, raiseAlert, closeInc, postPropose, asFault, goPartial, simBtn, runSchedule, kindFill, mapSVG, legend, SCREENS, VIEWONLY, NAV, HOME, fname, head, floorTabs, XCOLS, TPL_VER, SAMPLE_ROWS, PRI_VN, codeIn, validate, mkRow, excelTime, readXlsx, splitCell, itemsTable, createReq, pgImport, newOne, newImp, tplModal, mst, isWait, isRun, isFailOpen, pgQueue, mEditModal, mCancelModal, planHistory, pgPlan, TKIND, tripCard, pgTrips, pgMHist, mTimeline, mInfoModal, feedHTML, mmss, awaitList, cargoShort, liveInc, pgLive, pgMqtt, pgRobot, pgSched, ACT, MIS_A, PHASE, phaseOf, sevOf, sevChip, phaseChip, cargoText, cargoWhy, misText, incOpts, pgInc, docTable, incRow, incDetail, SCN, SCN_G, NEED, scnOf, isDel, scnOk, scnCan, idleOk, demoTrip, ffTo, scnPick, brokerDown, scnRun, simPanel, loadKg, loadKpi, CONF_WHY, confCell, etaStop, cellsMini, slotsCard, pgStations, assumptionCard, fleetState, mkCls, durF, JOB, robotJob, pgDash, secH, pgReport, pgHist, PERM, seqPwReq, openReqs, PW_RULES, pwCheck, tempPw, pwTempModal, pwChangeModal, isLastAdmin, protMsg, pgUsers, floorUse, pgFloors, locUse, locBlockers, pgLocs, pgRobots, pgConfig, pgItems, pgLogs, lowCls, cellPct, pgPerf, perfStrip, FLOWS, PROPOSED, pgMapOfScreens, MODAL, openModal, closeModal, mv, mErr, mFoot, PICK_KINDS, RPFX, robotIdTaken, nextRobotId, homesFor, robotFresh, readRobotForm, initModal, robotModal, userModal, floorModal, locModal, mtypeModal, itemModal, rtypeModal, confirmModal, renderModal, renderModal0, PAGES, LIVE, mouseDown, protoBar, navHTML, myFloor, offFloor, ftoast, inFloor, render, renderShell0, renderPage, loginArt, liErr, pgLogin, pgForgot, pgPwFirst, go, signIn, loginAs, gotRobot, aiDownIncident, CHG, tipEl, acc, lastNav, SLOW, busyEl, legacyTick, renderLiveSide, nextImportId, nextPwReqId, isModalOpen }
