// Public catalog content. Images supplied by the site owner; stable IDs preserve reading position.
// {id:'name-id',name:'이름',categories:['fantasy'],image:'images/name.webp',
//  position:'50% 50%',description:'캐릭터 설명',url:'https://...'}
// Category IDs: daily, fantasy, apocalypse, sentinel, simulation, collab, other.
// The optional position changes the crop focus; the original image is never stretched.
export const catalog={characters:[
 {id:'sea',name:'세아',categories:['daily'],image:'./portrait-sea.png',position:'50% 42%'},
 {id:'jui',name:'주이',categories:['daily'],image:'./portrait-jui.png',position:'50% 40%'}
],worlds:{
 daily:'',fantasy:'',apocalypse:'',sentinel:'',simulation:'',collab:'',other:''
}};
