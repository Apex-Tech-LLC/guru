export const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
type Syntax = 'dateMarkers'|'clockMarkers'|'clockUnits'|'halfSuffix'|'rangeStart'|'rangeJoin'|'rangeEnd'|'delayBefore'|'delayAfter'|'every'|'partBeforeDay'|'monthEnd'|'weekFrom'|'nextWeekSuffix'|'localPlace'|'beforeLunch'|'afterLunch'|'beforeWork'|'afterWork'
type Table = {
  syntax: Record<Syntax,string[]>; suffixDays: Record<string,number>; clockH: boolean; dayFirst: boolean; excludes: string[]
  weekdays: Record<string, number>; months: Record<string, number>; relative: Record<string, number>
  parts: Record<string, 'morning'|'midday'|'afternoon'|'evening'>; units: Record<string, number>
  numbers: Record<string, number>; with: string[]; and: string[]; places: string[]; verbs: string[]
  repeats: Record<string, string>; halves: Record<string, number>; counts: string[]
  meals: Record<string, [number,number]>; spans: Record<string,string>; markers: string[]
}
export const english: Table = {
  syntax:{dateMarkers:['on','in','by','before'],clockMarkers:['at','@','around','by','before'],clockUnits:['h'],halfSuffix:[],rangeStart:['from'],rangeJoin:['-','to','until','till'],rangeEnd:['until','till'],delayBefore:['in'],delayAfter:[],every:['every'],partBeforeDay:[],monthEnd:['end of the month','the last day of the month'],weekFrom:['a week from'],nextWeekSuffix:['next week'],localPlace:[],beforeLunch:['before lunch'],afterLunch:['after lunch'],beforeWork:['before work'],afterWork:['after work']},
  suffixDays:{},clockH:false,dayFirst:false,excludes:[],
  weekdays: {sunday:0,sun:0,monday:1,mon:1,tuesday:2,tue:2,tues:2,wednesday:3,wed:3,thursday:4,thu:4,thurs:4,friday:5,fri:5,saturday:6,sat:6},
  months: {january:1,jan:1,february:2,feb:2,march:3,mar:3,april:4,apr:4,may:5,june:6,jun:6,july:7,jul:7,august:8,aug:8,september:9,sep:9,sept:9,october:10,oct:10,november:11,nov:11,december:12,dec:12},
  relative: {'the day after tomorrow':2,today:0,tomorrow:1,tmrw:1,yesterday:-1,tonight:0},
  parts: {morning:'morning',midday:'midday',afternoon:'afternoon',evening:'evening',night:'evening',tonight:'evening'},
  units: {minute:1,minutes:1,min:1,mins:1,m:1,hour:60,hours:60,hr:60,hrs:60,h:60,day:1440,days:1440,week:10080,weeks:10080},
  numbers: {a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,half:0.5,quarter:0.25,first:1,second:2,third:3,fourth:4,last:-1},
  with:['with','w','w/'],and:['and','&'],places:['at','in','@','on','via'],verbs:['call','meet','visit','ask','email','text','send','talk','see'],
  repeats:{daily:'day',weekly:'week',monthly:'month','every day':'day','every weekday':'weekday','every week':'week','every morning':'morning','every 2 weeks':'fortnight'},
  halves:{breakfast:0,brunch:0,standup:0,sunrise:0,morning:0,dinner:12,supper:12,drinks:12,table:12,party:12,concert:12,show:12,theatre:12,movie:12,cinema:12,bar:12,night:12,evening:12,afternoon:12},
  counts:['km','mile','miles','people','person','pages','page','dollars','percent','ideas','items','seats'],
  meals:{breakfast:[7,10],brunch:[10,13],lunch:[11.5,14],dinner:[18,21],supper:[18,21]},
  spans:{'next week':'week+1','this week':'week','this weekend':'weekend','next month':'month+1','this month':'month','this year':'year','next year':'year+1'},markers:[],
}
export const vietnamese: Table = {
  syntax:{dateMarkers:['ngày','trước'],clockMarkers:['lúc'],clockUnits:['h','giờ'],halfSuffix:['rưỡi'],rangeStart:['từ'],rangeJoin:['đến'],rangeEnd:['đến'],delayBefore:[],delayAfter:['nữa'],every:['mỗi'],partBeforeDay:['sáng','trưa','chiều','tối'],monthEnd:['cuối tháng'],weekFrom:[],nextWeekSuffix:['tuần sau','tuần tới'],localPlace:['văn phòng'],beforeLunch:[],afterLunch:[],beforeWork:[],afterWork:[]},
  suffixDays:{mai:1,nay:0},clockH:true,dayFirst:true,excludes:['with','at','on','for','the','and','tomorrow','meeting','call','lunch','dinner',...Object.keys(english.weekdays)],
  weekdays:{'thứ hai':1,'thứ ba':2,'thứ tư':3,'thứ năm':4,'thứ sáu':5,'thứ bảy':6,'chủ nhật':0,t2:1,t3:2,t4:3,t5:4,t6:5,t7:6,cn:0},
  months:{'tháng 1':1,'tháng 2':2,'tháng 3':3,'tháng 4':4,'tháng 5':5,'tháng 6':6,'tháng 7':7,'tháng 8':8,'tháng 9':9,'tháng 10':10,'tháng 11':11,'tháng 12':12},
  relative:{'hôm nay':0,'ngày mai':1,'ngày kia':2},
  parts:{sáng:'morning',trưa:'midday',chiều:'afternoon',tối:'evening'},
  units:{phút:1,tiếng:60,giờ:60,ngày:1440,tuần:10080},
  numbers:{một:1,hai:2,ba:3,bốn:4,năm:5,sáu:6,bảy:7,tám:8,chín:9,mười:10,nửa:0.5},
  with:['với'],and:['và'],places:['ở','tại'],verbs:['gọi','gặp','hẹn','nhắn'],
  repeats:{'mỗi ngày':'day','hằng ngày':'day','hằng tuần':'week','mỗi tuần':'week','mỗi sáng':'morning'},
  halves:{'ăn sáng':0,'ăn tối':12,sáng:0,chiều:12,tối:12},counts:['người','trang','cây'],
  meals:{'ăn sáng':[7,10],'ăn trưa':[11.5,14],'ăn tối':[18,21]},
  spans:{'tuần này':'week','tuần sau':'week+1','tuần tới':'week+1','tháng sau':'month+1','cuối tuần':'weekend'},
  markers:['họp','gọi','gặp','hẹn','nhắn','lúc','ngày','giờ','tiếng','phút','chiều','sáng','trưa','tối','với','ở','tại','thứ','tuần','tháng'],
}
export const languages = [english,vietnamese]
export function dictionary<K extends Exclude<keyof Table,'syntax'|'clockH'|'dayFirst'|'excludes'>>(key: K): Table[K] {
  const entries = languages.map(l => l[key])
  return (Array.isArray(entries[0]) ? entries.flat().map(s => fold(s as string)) : Object.fromEntries(entries.flatMap(e => Object.entries(e).map(([k,v]) => [fold(k),v])))) as Table[K]
}
export const weekdays = dictionary('weekdays'), months = dictionary('months'), units = dictionary('units'), numbers = dictionary('numbers')
export const parts = dictionary('parts'), halves = dictionary('halves'), meals = dictionary('meals')

const syntaxWords = Object.fromEntries(Object.keys(english.syntax).map(k=>[k,languages.flatMap(l=>l.syntax[k as Syntax]).map(fold)])) as Record<Syntax,string[]>
export const terms = (name:Syntax):string[] => syntaxWords[name]
export const is = (word:string,name:Syntax):boolean => syntaxWords[name].includes(word)
export const suffixDays = dictionary('suffixDays')
