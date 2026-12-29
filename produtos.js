// EDITE AQUI: dados da loja e dos produtos.
// Os campos opcionais marcados como "" ou null ficam ocultos automaticamente.
const LOJA = {
  nome: "Sua Loja",   // nome da sua loja
  whatsapp: "",       // com DDI e DDD, só números. Ex.: "5511999998888"
  instagram: "",      // opcional, sem @. Ex.: "sualoja.energeticos"
  horario: "",        // opcional. Ex.: "Seg a Sáb · 10h às 22h"
  endereco: "",       // opcional. Ex.: "Retirada no centro · Entrega na região"
};

// preco: use número (ex.: 9.9) ou null para "Sob consulta"
// cor: fundo do destaque | tinta: cor do texto sobre esse fundo
// Campos opcionais por produto:
//   esgotado: true      -> exibe como indisponível
//   destaque: true      -> prioriza no topo da lista
//   origem: "Argentina" -> exibe selo de origem
//   badge: "Novidade"   -> selo curto no card
const PRODUTOS = [
  {id:"mango",    nome:"Mango Loco",             linha:"Juice",       sabor:"Energético com suco, sabor manga.",             ml:null, preco:null, cor:"#1596d4", tinta:"#04121c", destaque:true},
  {id:"original", nome:"Energy Original",        linha:"Clássicos",   sabor:"O sabor tradicional, na lata preta.",           ml:473,  preco:null, cor:"#7ed321", tinta:"#0a1600"},
  {id:"ruby",     nome:"Ultra Fantasy Ruby Red", linha:"Zero açúcar", sabor:"Zero açúcar, na lata rosa.",                    ml:null, preco:null, cor:"#f0559f", tinta:"#230312"},
  {id:"sunrise",  nome:"Ultra Sunrise",          linha:"Zero açúcar", sabor:"Zero açúcar, com toque de laranja.",            ml:null, preco:null, cor:"#ff7a14", tinta:"#210d00"},
  {id:"ultra",    nome:"Ultra",                  linha:"Zero açúcar", sabor:"Leve e sem açúcar, na lata branca.",            ml:500,  preco:null, cor:"#dfe6ea", tinta:"#0d1418"},
  {id:"zero",     nome:"Energy Zero Sugar",      linha:"Zero açúcar", sabor:"A linha clássica sem açúcar.",                  ml:null, preco:null, cor:"#3fb950", tinta:"#031407"},
  {id:"doctor",   nome:"The Doctor",             linha:"Importados",  sabor:"Edição The Doctor, importada da Argentina.",    ml:473,  preco:null, cor:"#ffd60a", tinta:"#1c1600", origem:"Argentina"},
  {id:"reserve",  nome:"Reserve Ananá",          linha:"Importados",  sabor:"Reserve sabor abacaxi.",                        ml:null, preco:null, cor:"#f2c230", tinta:"#1a1200"},
];
