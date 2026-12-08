import { useBusinessData } from '../business/model';
import { Link } from '../router';
import { Blocks, type Block } from './Content';

type Banner={id:string;title:string;body:Block[];link_url:string|null};
// Published CMS banners (plain-text snapshots) for the local campaign list. An empty path fetches nothing.
export function usePublishedBanners(audience:'all'|'reviewer'|'business'|''){
 return useBusinessData<Banner[]>(audience?'/content?kind=banner&audience='+audience:'');
}
// Renders nothing on error or when there is no banner.
export function BannerList({rows}:{rows?:Banner[]}){
 if(!rows?.length)return null;
 return <>{rows.map(b=><aside className="p2-banner" key={b.id} aria-label="안내">
  <strong>{b.title}</strong><Blocks blocks={b.body}/>
  {b.link_url&&(b.link_url.startsWith('/')?<Link className="link" to={b.link_url}>자세히 보기</Link>
   :<a className="link" href={b.link_url} target="_blank" rel="noreferrer">자세히 보기</a>)}
 </aside>)}</>;
}
export default function PublishedBanners({audience}:{audience:'all'|'reviewer'|'business'}){
 return <BannerList rows={usePublishedBanners(audience).data}/>;
}
