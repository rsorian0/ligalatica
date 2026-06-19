import { pp } from '../components/ui/PixelArt.jsx';

export const MOOD_ICON={
  "Ação":"macao","Drama":"mdrama","Mistério":"mmisterio","Comédia":"mcomedia",
  "Tensão":"mtensao","Tragédia":"mtragedia","Vitória":"mvitoria","Horror":"mhorror",
  "Revelação":"mrevelacao","Romance":"mromance","Exploração":"mexplora","Política":"mpolitica",
};

export const CAT_ICON={
  "fantasia":"cat_fantasia","sci-fi":"cat_scifi","horror":"cat_horror","investigacao":"cat_invest",
  "pos-apo":"cat_posap","historico":"cat_historico","steampunk":"cat_steampunk","outro":"cat_outro",
};

export const SCENES={
  yze: pp([
    'NNNNNNNNNNNNNNNNNNNN',
    'NS_NNNNNNNNNNNNS_NNN',
    'NNNNNNNNNNNNNNNNNNNN',
    'NNNNNNNNN_NNNNNNNNNN',
    'NNNNNNNN_G_NNNNNNNNN',
    'NNNNNNN_GGG_NNNNNNNN',
    'NNNNNNN_GwG_NNNNNNNN',
    'NNNNNNN_GGG_NNNNNNNN',
    'NNNNNN_GGGGG_NNNNNNN',
    'NNNNNNN_EeE_NNNNNNNN',
    'NNNNS_NNNNNNNNNS_NNN',
    'NNNNNNNNNNNNNNNNNNNN',
  ].join('\n')),
  vaesen: pp([
    'NNNNNNNNNNNNNNNNNNNN',
    'NNNNNMMMMNNNNNNSNNNN',
    'NNNNNMMMMMMNNNNNNNN_',
    'NNNNNMMmwMMNNNNNNNNN',
    'NNNNNNNMMMMNNNNNN_NN',
    'NNNNNNNNNNaaNNNNNNNN',
    'NNNNNNNNNaaaaaNNNNNN',
    'NNNNNNNNNAAAAaNNNNNN',
    'NNNNNNNNNAmAmaNNNNNN',
    'NNNNNNNNNAmAmaNNNNNN',
    'NS_NNNNNNNNNNNNNNS_N',
    'NNNNNNNNNNNNNNNNNNNN',
  ].join('\n')),
  _: pp([
    'NNNNNNNNNNNNNNNNNNNN',
    'NS_NNNNNNNNNNNNS_NNN',
    'NNNNNNNNNNNNNNNNNNNN',
    'NNNNNNNGGNNNNNNNNNN_',
    'NNNNNNNGGGNNNNNNNNNN',
    'NNNNNNNGGGNNNNNNNNN_',
    'NNNNNN_GGGGG_NNNNNNN',
    'NNNNNNN_GwG_NNNNNNNN',
    'NNNNNNN__G__NNNNNNNN',
    'NNNNNNNNNNNNNNNNNNNN',
    'NNNNS_NNNNNNNNNS_NNN',
    'NNNNNNNNNNNNNNNNNNNN',
  ].join('\n')),
};
