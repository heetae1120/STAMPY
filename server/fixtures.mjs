
import { one } from './records.mjs';
import { writeCampaign, moveCampaign } from './campaigns.mjs';
import { apply, decideApplications, updateExperience, submitReview, moderate } from './workflow.mjs';

const operator={id:'operator',role:'admin'};
const reviewer=id=>({id,role:'reviewer'});

async function registerExampleVenue(tx,campaign){
  const {brand,venue,region,visit}=campaign.details;
  const org=campaign.organization_id;
  const created=await one(tx,'INSERT INTO brands(organization_id,profile) VALUES($1,$2) RETURNING id',
    [org,{name:brand,category:'cafe',description:'지도 작동 확인을 위한 개발용 가상 브랜드'}]);
  const place=await one(tx,`INSERT INTO venues(organization_id,brand_id,profile,verified,map_approved)
    VALUES($1,$2,$3,true,true) RETURNING id`,[org,created.id,{...visit,name:venue,region,category:'cafe'}]);
  await tx.query('UPDATE campaigns SET brand_id=$2,venue_id=$3 WHERE id=$1',[campaign.id,created.id,place.id]);
}
export async function seedDevelopmentCampaigns(db) {
  await db.transaction(async tx=>{
    const old=(await tx.query("SELECT * FROM campaigns WHERE details->>'brand'='Phase 02 시드' AND kind='visit' AND title='가상 매장 방문 체험' LIMIT 1")).rows[0];
    if(old){if(!old.venue_id)await registerExampleVenue(tx,old);return;}
    const current=Date.now();
    const at=days=>new Date(current+days*86400000).toISOString();
    const sticker=(await tx.query('SELECT id FROM sticker_defs ORDER BY id LIMIT 1')).rows[0];
    const draft={
      organization_id:'active-shop',title:'가상 매장 방문 체험',brand:'Phase 02 시드',venue:'가상 테스트 카페',
      kind:'visit',category:'cafe',quota:3,stamps:2,sticker_id:sticker.id,channels:['blog','instagram'],
      recruit_start:at(-2),recruit_end:at(5),announce_at:at(6),experience_start:at(7),experience_end:at(10),review_due:at(14),
      region:'서울',image:'',gallery:[],offer:'테스트 음료와 디저트',benefit:'개발용 체험 예시',
      eligibility:[],conditions:['가상 계정만 신청'],mission:['체험 과정과 제공 사실을 설명'],keywords:[],notices:['가상 매장입니다.'],
      visit:{address:'서울 개발용 가상 주소',latitude:37.55,longitude:126.99,naverUrl:'',hours:'11:00~17:00',reservation:true,
        companions:1,excludedDays:[],menu:'예시 디저트',extraCost:'없음'},
    };
    async function move(c,state,now=at(0)){
      return moveCampaign(tx,operator,c.id,{state,version:c.version,reason:'개발 시드'},now);
    }
    async function open(body,now=at(0)){
      let campaign=await writeCampaign(tx,operator,body);
      campaign=await move(campaign,'pending',now);
      campaign=await move(campaign,'approved',now);
      return move(campaign,'open',now);
    }
    const insert=(c,id,now=at(0))=>apply(tx,reviewer(id),c.id,{channel:'blog',channelUrl:'https://blog.example.com/'+id,
      message:'개발 시드 신청',plan:'제공 사실이 명시된 테스트 후기',availability:'평일 오전',agree:true},now);
    const ongoing=await open(draft);
    await registerExampleVenue(tx,ongoing);
    await insert(ongoing,'active');
    let historical=await open({...draft,title:'승인된 가상 콘텐츠 미션',kind:'editorial',category:'other',
      recruit_start:at(-11),recruit_end:at(-9),announce_at:at(-8),experience_start:at(-7),experience_end:at(-6),review_due:at(-4)},at(-10));
    const application=await insert(historical,'excellent',at(-10));
    historical=await move(historical,'closed',at(-9));
    historical=await move(historical,'selecting',at(-8));
    await decideApplications(tx,operator,historical.id,{ids:[application.id],status:'selected',reason:'개발 시드'});
    historical=await move(historical,'experiencing',at(-7));
    await updateExperience(tx,operator,application.id,{action:'completed',reason:'개발 시드'});
    const review=await submitReview(tx,reviewer('excellent'),application.id,{channel:'blog',url:'https://blog.example.com/example',
      additional:[],missions:[0],experienced:true,disclosed:true},at(-5));
    await moderate(tx,operator,review.id,{decision:'approved',revision:review.revision,experienced:true,mission:true,disclosed:true});
    historical=await move(historical,'reviewing',at(-5));
    await move(historical,'completed',at(-4));
  });
}

// Development-only example reward so the console's reward screens have something to show. Stock is added
// through a recorded movement, like any real inventory change.
export async function seedDevelopmentRewards(db) {
  await db.transaction(async tx=>{
    const created=await tx.query(`INSERT INTO reward_items(id,name,description,cost,per_account_limit,active,created_by)
      VALUES('dev-sample-voucher','개발용 예시 교환권','개발 환경 확인용 가상 상품이에요. 실제로 지급되지 않아요.',3,2,true,'operator')
      ON CONFLICT(id) DO NOTHING RETURNING id`);
    if(!created.rows.length)return;
    await tx.query("UPDATE reward_items SET stock=5 WHERE id='dev-sample-voucher'");
    await tx.query(`INSERT INTO reward_stock_movements(item_id,delta,kind,reason,actor_id)
      VALUES('dev-sample-voucher',5,'adjustment','개발용 예시 입고','operator')`);
  });
}
