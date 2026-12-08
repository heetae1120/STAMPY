import { useBusinessData } from '../business/model';
import { Link } from '../router';
import { Blocks, type Block } from './Content';

// Shows published CMS banners (plain-text snapshots) on the local campaign list. Renders nothing on error.
export default function PublishedBanners({audience}:{audience:'all'|'reviewer'|'business'}){
 const data=useBusinessData<{id:string;title:string;body:Block[];link_url:string|null}[]>('/content?kind=banner&audience='+audience);
 if(!data.data?.length)return null;
 return <>{data.data.map(b=><aside className="p2-banner" key={b.id} aria-label="안내">
  <strong>{b.title}</strong><Blocks blocks={b.body}/>
  {b.link_url&&(b.link_url.startsWith('/')?<Link className="link" to={b.link_url}>자세히 보기</Link>
   :<a className="link" href={b.link_url} target="_blank" rel="noreferrer">자세히 보기</a>)}
 </aside>)}</>;
}
