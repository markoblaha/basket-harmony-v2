"""Slovná kontrola riadkov surovín: každé obsahové slovo nášho riadku musí mať náprotivok v riadku stránky a naopak.
Stránka môže byť česká – EQ obsahuje české→slovenské kmene. Značky (navrh.BRANDS) sa nevyžadujú."""
import re, unicodedata
def norm(s): return "".join(c for c in unicodedata.normalize("NFD", (s or "").lower()) if unicodedata.category(c) != "Mn")
STOP = set("teglik tegliky teglikov hrnceky hrnceka hrnceku hrst hrs hrsti hrnek hrnc hrncek hrncky hrnku hrnky polievkova polievkove polievkovych polievkovej lyzica lyzice lyzic lyzicka lyzicky lyzicku lyzicok lyzickou cajova cajove cajovej cajovych cajovou lzice lzic lzicka lzicky lzicku lzicek svazek zvazok zvazku plechovka plechovky konzerva konzervy kelimek kelimky a aj na z zo do s so v vo k ku pre pro po alebo nebo ci podla dle chuti alebo prip pripadne napr napriklad cca asi ks g ml kg l dl bal balicek balicka balicky balicku balíček kus kusy kusu kusov the of and or for".split())
# CZ→SK ekvivalenty (normalizované, kmeň)
EQ = [("lzic","lyzic"),("lzick","lyzick"),("pl","lyzic"),("pl","polievk"),("cl","lyzick"),("cl","cajov"),("vejc","vajc"),("vejc","vajec"),("zlout","zlt"),("bilk","biel"),
 ("mouk","muk"),("cukr","cukor"),("smetan","smotan"),("mlek","mliek"),("mlec","mliec"),("lusk","struk"),("semin","zrnie"),("kur","kor"),("sul","sol"),("spetk","stipk"),
 ("mouck","prask"),("krupic","krystal"),("rozin","hrozien"),("povidl","lekvar"),("zavaren","zavaran"),("orisk","orech"),("ores","orech"),("droz","droz"),("maslo","masl"),
 ("hladk","hladk"),("polohrub","polohrub"),("hrub","hrub"),("pseni","psen"),("jabl","jabl"),("hrus","hrus"),("svestk","slivk"),("svestk","sliv"),("tresn","seresn"),("tresn","ceresn"),
 ("visn","visn"),("boruvk","cucoried"),("malin","malin"),("jahod","jahod"),("citron","citron"),("pomeran","pomaran"),("limet","limet"),("vanilk","vanilk"),("skoric","skoric"),
 ("kakao","kakao"),("cokolad","cokolad"),("hork","hork"),("mlecn","mliec"),("bil","biel"),("tuk","tuk"),("sadl","mast"),("olej","olej"),("rostlin","rastlin"),("slunecn","slnecn"),
 ("prasek","prasok"),("kypric","peciv"),("kypric","kypri"),("perni","pern"),("kvasnic","drozd"),("tvaroh","tvaroh"),("tvrd","tvrd"),("mekk","makk"),("mehk","makk"),("teplot","teplot"),
 ("pokojov","izbov"),("nastrouh","nastruh"),("strouh","struh"),("nakrajen","nakraj"),("rozpust","rozpust"),("rozehr","zohriat"),("vlazn","vlazn"),("studen","studen"),("ledov","ladov"),
 ("smazen","vypraz"),("smaz","vypraz"),("posypan","posypan"),("potren","potret"),("vymazan","vymasten"),("vymaz","vymast"),("vysypan","vysypan"),("popraseni","poprasen"),("slepen","zlepen"),
 ("dozdob","ozdob"),("ozdob","ozdob"),("zdoben","zdoben"),("sleh","sleh"),("ke slehani","slahan"),("slehan","slahan"),("slehack","slahack"),("vareni","varen"),("vode","vod"),("vod","vod"),
 ("zakysan","kysl"),("kysel","kysl"),("tekut","tekut"),("smetanov","smotanov"),("mletyc","mlet"),("mlet","mlet"),("loupan","lupan"),("plat","plat"),("nasekan","nasekan"),("sekan","sekan"),
 ("pecen","pecen"),("pec","pec"),("formy","form"),("form","form"),("pekac","peka"),("plech","plech"),("trosk","trosk"),("trochu","trosk"),("navic","navyse"),("dals","dals"),("vic","viac"),
 ("prip","prip"),("potreb","potreb"),("pripad","prip"),("lze","da"),("nahradit","nahrad"),("nahradi","nahrad"),("rum","rum"),("tuzem","tuzem"),("kandov","kandiz"),("ovoc","ovoc"),
 ("kral","kral"),("bramb","zemiak"),("mrkev","mrkv"),("ryz","ryz"),("ovesn","ovsen"),("vlock","vlock"),("kokos","kokos"),("mandl","mandl"),("lisk","lieskov"),("vlask","vlask"),
 ("arasid","arasid"),("burak","arasid"),("med","med"),("javor","javor"),("sirup","sirup"),("syr","syr"),("parmaz","parmez"),("zelatin","zelatin"),("skrob","skrob"),("solamyl","skrob"),
 ("prisad","prisad"),("koren","koren"),("hrebic","klinc"),("muskat","muskat"),("badyan","badian"),("kardamom","kardamon"),("zazvor","zazvor"),("drcen","drven"),("cerstv","cerstv"),
 ("susen","susen"),("susen","susien"),("piskot","piskot"),("oplat","oblat"),("listov","listkov"),("testo","cest"),("test","cest"),("pomeranc","pomaranc"),("citronov","citronov"),
 ("stav","stav"),("kury","kor"),("kura","kor"),("kuru","kor"),("propla","prepla"),("oloup","olup"),("jadri","jadr"),("bez","bez"),("pulk","polk"),("pul","pol"),("ctvrt","stvrt"),
 ("velk","velk"),("mal","mal"),("stredn","stredn"),("zral","zrel"),("vychlaz","vychlad"),("chlaz","chlad"),("tmav","tmav"),("svetl","svetl"),("trtin","trstin"),("hnedy","hned"),
 ("vanilin","vanilin"),("extrakt","extrakt"),("aroma","arom"),("konzerv","konzerv"),("plechov","plechov"),("slazen","sladen"),("neslazen","nesladen"),("kondenzovan","kondenzovan"),
 ("rozvar","rozvar"),("svarak","varen"),("nalev","nalev"),("punc","punc"),("liker","liker"),("vino","vin"),("cerven","cerven"),("bil","biel"),("pivo","piv"),("kava","kav"),("kav","kav"),
 ("instant","instant"),("rozpustn","rozpustn"),("espres","espres"),("caj","caj"),("kousk","kusk"),("kousk","kuso"),("platky","platk"),("plat","plat"),("kostk","kock"),("kostic","kock"),
 ("hrst","hrst"),("hrnek","hrnc"),("hrnk","hrnc"),("kelim","kelim"),("sklenic","pohar"),("sacek","vrecuk"),("sack","vrecuk"),("tabulk","tabul"),("ctver","stvor"),("plat","plat")]
def tok(s):
    s = re.sub(r"\b(PL|pl)\b", " ", s); s = re.sub(r"\b(ČL|čl|KL)\b", " ", s); s = norm(s); s = re.sub(r"\d+([.,]\d+)?", " ", s)
    return [w for w in re.findall(r"[a-z]+", s) if len(w) >= 3 and w not in STOP]
def lev(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]
def match(w, pw, sk, rev=False):
    for p in pw:
        if rev:
            if w[:4] == p[:4] or (len(w) <= 4 and w[:3] == p[:3]) or lev(w[:5], p[:5]) <= 1: return True
            if any((c in w and s in p) or (s in w and c in p) for c, s in EQ): return True  # oboma smermi (SK slovo proti CZ stránke)
            continue
        if w[:4] == p[:4] or (len(w) <= 4 and w[:3] == p[:3]) or lev(w[:5], p[:5]) <= 1: return True
        for c, s in EQ:
            if c in p and s in w: return True
    return False
EQ += [("tmav","hork"),("vypeck","kostk"),("odpeck","kostk"),("vypeck","kôstk"),("svaz","zvaz"),("zmekl","makk"),("mekk","makk"),("rybiz","ribezl"),("merun","marhul"),("pul","napol"),
 ("propas","prepas"),("pokap","pokvapk"),("strouz","struc"),("kmin","rasc"),("veprov","bravc"),("vepr","bravc"),("kousek","kus"),("kousk","kus"),("velikost","velkost"),("dyn","tekvic"),
 ("lnen","lan"),("prelit","poliat"),("prelit","polie"),("ocet","oct"),("mucenk","maracuj"),("jin","in"),("hovez","hovadz"),("pepr","koren"),("pepr","cier"),("hera","stuzen"),("hera","tuk"),
 ("cesnek","cesnak"),("cibul","cibul"),("kmin","kmin"),("paprik","paprik"),("cuket","cuket"),("dyne","tekvic"),("dyni","tekvic"),("kukuric","kukuric"),("zmrzl","zmrzl"),("mrazen","mrazen"),
 ("smes","zmes"),("lisk","liesk"),("orisk","oriesk"),("ores","oriesk"),("kral","kral"),("vrchovat","vrchovat"),("plnotuc","plnotuc"),("polotuc","polotuc"),("tucn","tucn"),("nizkotuc","nizkotuc")]
def kw(a, b):
    """počet obsahových slov riadku b, ktoré majú náprotivok v riadku a (bez jednotiek)."""
    pw = tok(a); return sum(1 for w in tok(b) if match(w, pw, False))
EQ += [("zmekl","zmakn"),("smes","zmes"),("podmasl","cmar"),("orisek","oriesk"),("oriesk","oriesk"),("uslehan","vyslah"),("slehan","slah"),("vyskrab","vydlab"),("strouhan","struhan"),
 ("prosat","preosia"),("proplach","preplach"),("omyt","umyt"),("nejlep","najlep"),("kostce","kock"),("kostk","kock"),("zchladl","vychladn"),("zchladl","vychlad"),("vymack","vytlac"),
 ("valu","podsyp"),("tuzemak","tuzem"),("reck","grec"),("predem","vopred"),("plechu","plech"),("typu","typ"),("formy","form"),("vypeck","kostk"),("odpeck","kostk")]
def sim(a, b):
    """podobnosť riadku stránky a a nášho riadku b: zhodné slová mínus slová navyše / chýbajúce"""
    pw, ow = tok(a), tok(b)
    m1 = sum(1 for w in ow if match(w, pw, False)); m2 = sum(1 for w in pw if match(w, ow, False, rev=True))
    return m1 - 0.5 * (len(ow) - m1) - 0.5 * (len(pw) - m2)
EQ += [("hork","horuc"),("kapk","kvapk"),("kapek","kvapiek"),("lep","leps"),("dohromady","spolu"),("odstopk","stopk"),("zbaven","bez"),("ochucen","dochuten"),
 ("pocukr","posyp"),("val","dosk"),("pomouc","popras"),("slupc","supk"),("jisk","zaprazk"),("nudl","rezanc"),("barviv","farbiv"),("oddelen","zvlast"),("min","aspon"),
 ("prouzk","pruzk"),("krasn","pekn"),("plod","ovoc"),("odpeck","kostk"),("zchlad","vychlad"),("chladn","studen"),("rozlam","nalam"),("vymack","vytlac"),("rozmack","roztlac"),
 ("mucen","maracuj"),("velikost","velkost"),("hned","tmav"),("sekan","nasekan"),("mlet","pomlet"),("umlet","zomlet"),("jsem","som"),("treba","napr"),("pouzil","napr"),("ceste","cerstv"),("hvezd","hviezd"),("svitek","tycink"),("zred","zried"),("rozred","zried"),("mohou","mozu"),("fik","fig"),("ne","nie"),("ohrat","zohriat"),("lehce","mierne"),("lehce","zlahk"),("jakakoli","akakolv"),("nadivk","plnk"),("naplne","plnk"),("tegl","kelim"),("cukor","cukr"),("zltok","zlt")]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navrh
IGN = set(tok(re.sub(r"\(\?<[=!][^)]*\)|\(\?=[^)]*\)|[\\()|?:\[\]´'’‘.&]", " ", navrh.BRANDS))) | set("psenicna psenicne psenicnou psenicnej podle navic lze viz neco fincarre care caree paloucek glodessa farmland stanok slepici".split())
def diff(page_line, our_line, sk=False):
    """(slová navyše u nás, slová zo stránky, ktoré u nás chýbajú)"""
    pw, ow = tok(page_line), tok(our_line)
    return [w for w in ow if not match(w, pw, sk)], [w for w in pw if w not in IGN and not match(w, ow, sk, rev=True)]

def podobnost(a, b):
    """0–1: podiel slov dvoch textov, ktoré majú náprotivok v druhom (CZ/SK)."""
    pa, pb = tok(a), tok(b)
    if not pa or not pb: return 0.0
    x = sum(1 for w in pa if match(w, pb, False, rev=True)); y = sum(1 for w in pb if match(w, pa, False))
    return (x + y) / (len(pa) + len(pb))

def pokrytie(a, b):
    """0–1: podiel slov textu a, ktoré majú náprotivok v texte b (CZ/SK)."""
    pa, pb = tok(a), tok(b)
    if not pa: return 1.0
    return sum(1 for w in pa if match(w, pb, False, rev=True)) / len(pa)
# Polievky – dávka 2 (Apetit): české slová, ktoré sa prekladajú inak
EQ += [("houb","hub"),("kolec","koliesk"),("drhnut","drven"),("krouz","kruz"),("zbyt","zvys"),("petrzelk","vnat"),("polevk","polievk"),("rohlik","rozk"),
 ("zeli","kapust"),("kysan","kysl"),("pokrajen","nakraj"),("zaber","ziab"),("kulic","guloc"),("vnitrnost","vnutornost"),("mlici","mliec"),("rajcat","paradajk"),
 ("rapikat","stonk"),("barev","fareb"),("lze","mozn"),("pote","potom")]
EQ += [("kure","kurc"),("rapik","stonk"),("klin","mesiac"),("slepic","sliepk"),("slupk","supk"),("cely","cel"),("vets","vacs"),("snit","vetvick"),
 ("jatr","pecen"),("odblan","zbaven"),("odblan","blan")]
STOP |= {"hrste"}
# Polievky – dávka 4 (Apetit)
EQ += [("odrhn","otrh"),("chleb","chlieb"),("kuz","koz"),("uzen","uden"),("buc","boc"),("zebr","rebr"),("uchov","uschov"),("celku","vcelku"),("zakvas","kvas"),
 ("viz","pozri"),("navic","tip"),("ocas","chvost"),("prouz","pasik"),("rajc","paradajk"),("druh","druh"),("skelet","kostr"),("ohan","chvost"),("svick","svieck"),
 ("kyt","stehn"),("bal","balen"),("rybi","ryb"),("semen","semien"),("ital","talian"),("drubez","hydin"),("kulic","gul"),("soli","sol"),("okap","kvapk"),("porek","por"),("snit","vetvic")]
STOP |= {"pokud", "pri"}
EQ += [("zebr","rebi"),("rajcat","paradaj")]
# Polievky – dávka 5 (Apetit)
EQ += [("vyjm","vyber"),("snadn","lahk"),("derov","dierov"),("pokraj","nakraj"),("rajc","paradaj"),("okurk","uhork"),("cern","cier"),("nate","vnat"),("alespon","aspon")]
STOP |= {"ich"}
STOP |= {"balenie", "baleni"}  # „1 bal“ / „1 balení“ / „1 balenie“ – jednotka
EQ += [("trhan","laman"),("vaz","hmotnost"),("utren","roztlac"),("skroj","mesiac"),("zavaren","kompot"),("houskov","zemlov"),("jehnec","jahnac"),("palic","hlav"),("horizontaln","vodorovn"),
       ("spek","slanin"),("naklad","steriliz"),("podeln","pozdlz"),("libov","chud"),("prorost","preraste"),("okurk","uhoriek"),("drobno","nadrobno"),("nov","nov")]
EQ += [("svazan","zviazan"),("stouchan","stlacen"),("tence","tenko"),("kapustic","ruzick"),("kapustic","kel"),("obou","oboch"),("kren","chren"),("zapras","popras")]
EQ += [("jalov","boriev"),("husi","husac"),("plecko","pliecko")]
EQ += [("kohout","kohut"),("rajsk","paradaj"),("muzou","mozu"),("temer","takmer"),("kachn","kacac"),("kachn","kacic"),("housk","zeml"),("rizk","rezn"),("rizk","rezan"),
       ("narad","nahrad"),("krut","morcac"),("dlouhozrn","dlhozrn"),("popr","prip"),("stejnomern","rovnak"),("napric","priecn"),("vyhonk","klick"),("chene","")]
EQ += [("prsa","prsn"),("lzick","lyzick"),("popr","prip")]
# Kuchyně Lidlu CZ (27. 11.)
EQ += [("petrzel","vnat"),("rerich","zeruch"),("rapikat","stopkov"),("zlut","zlt"),("lepiv","lepkav"),("lusten","strukov"),("cock","sosov"),("orisek","oriesok"),("syrovat","srvat"),
 ("zpusob","sposob"),("noky","nok"),("videnska","viedensk"),("blocek","blok"),("barev","farieb"),("tri","troch"),("hrneck","hrnc"),("pomouc","pomuc"),("vysypani","vysypan")]
IGN |= set("paloucku palouckem castello trawlic soave arriba gross atco alpengut pinot grigio premium cerstva porce reznikova".split())
EQ += [("pres","cez"),("oloup","osup"),("dzus","stav"),("chrest","sparg"),("lilek","baklazan"),("sladk","batat"),("brambor","batat"),("cizrn","cicer"),("jahl","psen"),("neboli","alias"),
 ("skopov","baran"),("vykap","odkvap"),("pulmesic","mesiac"),("castecn","ciastocn"),("klink","mesiac"),("cel","cel"),("hrnk","hrnc")]
IGN |= set("znacka apetina alnatura".split())
# davka32 (Kuchyně Lidlu CZ)
EQ += [("jahel","psen"),("kvetak","karfiol"),("kedlub","kalerab"),("pecek","kost"),("pecky","kost"),("barv","farb"),("zitn","razn"),("blum","sliv"),("rapik","stopk"),
       ("tunak","tuniak"),("jater","pecen"),("prsou","prs"),("lanyz","hluzov"),("selsk","sedliack"),("zrajic","zrejuc"),("set","siat"),("duznin","duzin"),("okurcick","uhor")]
IGN |= set("lovillio nas kraj next level meat icefield keramicky".split())
EQ += [("jodem","jodovan"),("kelimk","teglik"),("trist","triest"),("kaderav","kucerav"),("kaderav","kel"),("boruv","cucoried"),("piskavic","senovk"),("ridk","riedk"),
       ("lak","nalev"),("okurek","uhor"),("lilk","baklazan"),("svazek","zvazk")]
IGN |= set("italliamo gieroy mutenice".split())
# davka33 (Apetit)
EQ += [("neloup","neosup"),("nevyloup","neosup"),("ponechan","odlozen"),("slit","sced"),("pouze","len"),("celkem","spolu"),("siln","hrub"),("zakap","pokvap"),
       ("tomatov","paradajk"),("nati","vnat"),("mrkvi","mrkv"),("tzv","takzvan"),("filet","filiet"),("utren","roztret"),("dlouh","dlh"),("rouzickov","ruzickov"),("kapust","kel"),
       ("krupav","chrumkav"),("vrtul","vretien"),("jecn","jacmen"),("othan","otrhan")]
IGN |= set("testovina nikoli typ cersnekem".split())
