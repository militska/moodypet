import React from 'react'

const colors = {x:'#392d3c', w:'#fff9e8', o:'#ffa85c', b:'#f27b49', p:'#ff9396', r:'#ff526c', d:'#d93958', y:'#ffdc56', g:'#80d96e', a:'#63c6ff', l:'#398de9', s:'#efccb1'}
const sprites = {
pill:`
.......xxxxx..
......xrrrrrx.
.....xrwwrrrdx
....xrwrrrrrdx
...xxrrrrrrrdx
..xwwxrrrrrdx.
.xwwwwxrrrdx..
xwwwwwwxdxx...
xwwwwwwwxx....
xwwwwwwax.....
xwwwwaax......
.xwaaax.......
..xxxx........`,
heart:`
..xxx...xxx..
.xrrrxxxrrrx.
xrwrrrxrrrrrx
xrwwrrrrrrrrx
xrrrrrrrrrrdx
xrrrrrrrrrrdx
.xrrrrrrrrdx.
..xrrrrrrdx..
...xrrrrdx...
....xrrdx....
.....xdx.....
......x......`,
food:`
.......x.xxx..
......xgxgggx.
.......xggxx..
...xxx.xxxx...
..xrrrxxrrrx..
.xrwwrrrrrrrx.
.xrwrrrrrrrrx.
xrrrrrrrrrrrdx
xrrrrrrrrrrrdx
xrrrrrrrrrrrdx
.xrrrrrrrrrdx.
.xrrrrrrrrddx.
..xrrrddrddx..
...xxx..xxx...`,
joy:`
.....xxxxx.....
...xxwwwwwxx...
..xrrxwwwxaa x..
.xrwrrxwxaaaax.
.xrwrrrxaaaaax.
xrrrrrxwxaaaaax
xrrrrxwwwxaaaax
xwwwxwwwwwxxxx x
xwwwxwwwwwxyyyx
xwwxgxxxxxyyyyx
.wxgggggwxyyyx.
.xggggggwxwwxx.
..xgggggwwwxx..
...xxggww wxx...
.....xxxxx.....`.replaceAll(' ',''),
energy:`
.....xxxx....
...xxyyyx....
..xyyyyx.....
.xywwyx....x.
.xywwyx...xyx
xywwyyx....x.
xyyyyyx......
xyyyyyyx.....
xyyyyyyyxxxx.
.xyyyyyyyyyyx
.xyyyyyyyyox.
..xyyyyyyox..
...xxoooxx...
.....xxx.....`,
clean:`
......xx......
.....xaax.....
.....xaax.....
....xaaaax....
...xaaaaaax...
...xawa aaax...
..xawwaaaaax..
.xawwaaaaaaax.
.xawaaaaaaalx.
.xaaaaaaaaalx.
.xaaaaaaaallx.
..xaaaaaallx..
...xxllllxx...
.....xxxx.....`.replaceAll(' ',''),
cat:`
....xxx.............xxx....
...xooox...........xooox...
...xoooox.........xoooox...
..xoobo ooxxxxxxx xoooboox..
..xoppoooooooowwooooppox..
..xoppoooooooowwooooppox..
..xoooooobooobwwwoooooox..
.xooooooobooobwwwwwooooox.
.xwoooooowooowwwwwwwwooox.
xwwwoooowwwwwwwwwwwwwwwwx
xwwwwwwwwwwwwwwwwwwwwwwwx
xwwwwwwwwwwwwwwwwwwwwwwwx
xwwwwwwwwwwwwwwwwwwwwwwwx
xwwpppwwwwwwwwwwwwwpppwwx
xwwpppwwwwwwwwwwwwwpppwwx
.xwwwwwwwwwwwwwwwwwwwwwx.
..xxwwwwwwwwwwwwwwwwwxx..
....xsssswwwwwwwssssx....
...xoowwwwwwwwwwwwwoox...
...xobwwwwwwwwwwwwwbox...
...xoowwwwwwwwwwwwwoox...
...xwowwxwwwwwwwxwwowx...
...xwww sxwwwwwwwxswwwx...
....xxxxsxxxxxxxsxxxx....
`.replaceAll(' ',''),
tail:`
.....xxx
....xoox
...xooox
...xbbx.
..xoox..
xxoox...
wwwx....
xxx.....`
}
export const coats = {
  ginger:{name:'Рыжий', palette:colors},
  smoke:{name:'Дымчатый', palette:{...colors,o:'#8893ac',b:'#555e78',w:'#eef2fa',s:'#bec9dc'}},
  cocoa:{name:'Шоколадный', palette:{...colors,o:'#925842',b:'#613a36',w:'#ffdbad',s:'#dbab82'}},
  lilac:{name:'Сиреневый', palette:{...colors,o:'#b78af2',b:'#8856c6',w:'#f8eaff',s:'#dabcef'}},
  mint:{name:'Мятный', palette:{...colors,o:'#6ed9bd',b:'#319d93',w:'#e2fff0',s:'#ade8d7'}}
}
function Pixel({name,palette=colors}){
  const rows=sprites[name].trim().split('\n')
  const paths={}
  rows.forEach((row,y)=>[...row].forEach((c,x)=>{
    if(colors[c]) paths[c]=(paths[c]||'')+'M'+x+' '+y+'h1v1h-1z'
  }))
  return Object.entries(paths).map(([c,d])=><path key={c} fill={palette[c]} d={d}/>)
}
export function Icon({name}){
  const rows=sprites[name].trim().split('\n')
  return <svg aria-hidden="true" shapeRendering="crispEdges" viewBox={'0 0 '+rows[0].length+' '+rows.length}><Pixel name={name}/></svg>
}
export function Cat({sleep,happy,coat,grumpy}){
  const palette=coats[coat]?.palette ?? colors
  return <svg viewBox="-3 0 31 24" shapeRendering="crispEdges" aria-hidden="true">
    <g transform="translate(20 15)"><Pixel name="tail" palette={palette}/></g>
    <Pixel name="cat" palette={palette}/>
    <g fill={colors.x}>
      {grumpy ? <g className="grumpy">
        <path d="M4 8h2v1h2v1h2v1H7v-1H5V9H4zM21 8h-2v1h-2v1h-2v1h3v-1h2V9h1z"/>
        <path d="M5 11h4v1H8v1H6v-1H5zM16 11h4v1h-1v1h-2v-1h-1z"/>
        <path d="M10 15h1v-1h3v1h1v1h-1v-1h-3v1h-1z"/>
      </g> : <>
      {sleep ? <path d="M5 12h4v1H5zM16 12h4v1h-4z"/> :
        happy ? <path d="M5 12v-1h1v-1h2v1h1v1H8v-1H6v1zm11 0v-1h1v-1h2v1h1v1h-1v-1h-2v1z"/> :
        <g className="eyes"><path d="M6 10h2v3H6zM17 10h2v3h-2z"/></g>}
      <path d="M10 13h1v1h1v-1h1v1h1v-1h1v1h-1v1h-1v-1h-1v1h-1v-1h-1z"/>
      </>}
    </g>
  </svg>
}
