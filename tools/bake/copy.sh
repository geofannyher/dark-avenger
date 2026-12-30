O=/private/tmp/claude-501/s/458824969262/scratchpad/view/out;A=/Users/aviana/Documents/dark-avenger/src/assets
cp $O/w2.glb $A/masked.bin; cp $O/w0.glb $A/horned.bin; cp $O/k.glb assets/later/lady.bin # lady: disimpan untuk Archer/Mage
c(){ cp $O/$1.jpg $A/$2.webp; }
c w2C maskedRedC; c duskC maskedDuskC; c w2N maskedN; c w2M maskedM; c goldC hornedGoldC; c jadeC hornedJadeC; c fireC sword4FireC; c fireE sword4FireE
for s in 1 2 3 4; do cp $O/sword$s.glb $A/sword$s.bin; for t in C E N M; do c sword$s$t sword$s$t; done; done
