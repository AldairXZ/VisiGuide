import * as tf from '@tensorflow/tfjs';
import { bundleResourceIO } from '@tensorflow/tfjs-react-native';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

export interface DetectedObject {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

/**
 * Interfaz mínima que necesita la pantalla del bastón. La cumple tanto el
 * predictor local (modelo empaquetado) como el `ObjectDetection` de coco-ssd
 * que se usa como respaldo.
 */
export interface Predictor {
  detect(img: tf.Tensor3D, maxNumBoxes?: number, minScore?: number): Promise<DetectedObject[]>;
}

// Modelo incluido dentro de la app: no se descarga nada en el arranque.
const modelJson = require('../assets/models/ssdlite_mobilenet_v2/model.json');
const pesos = [
  require('../assets/models/ssdlite_mobilenet_v2/group1-shard1of5.bin'),
  require('../assets/models/ssdlite_mobilenet_v2/group1-shard2of5.bin'),
  require('../assets/models/ssdlite_mobilenet_v2/group1-shard3of5.bin'),
  require('../assets/models/ssdlite_mobilenet_v2/group1-shard4of5.bin'),
  require('../assets/models/ssdlite_mobilenet_v2/group1-shard5of5.bin'),
];

// Mismo mapa de clases que usa @tensorflow-models/coco-ssd internamente.
const { CLASSES } = require('@tensorflow-models/coco-ssd/dist/classes') as {
  CLASSES: { [id: number]: { displayName: string } };
};

type TypedArray = Float32Array | Int32Array | Uint8Array;

/**
 * Reproduce el post-procesado de coco-ssd (calculateMaxScores, NMS y
 * buildDetectedObjects) para poder usar el grafo cargado desde los assets.
 */
class ModeloLocal implements Predictor {
  private model: tf.GraphModel;

  constructor(model: tf.GraphModel) {
    this.model = model;
  }

  private calentar = async () => {
    // Primera ejecución con un tensor conocido: evita el tirón en el primer frame real.
    const entrada = tf.zeros([1, 300, 300, 3], 'int32');
    const salida = (await this.model.executeAsync(entrada)) as tf.Tensor[];
    await Promise.all(salida.map((t) => t.data()));
    salida.forEach((t) => t.dispose());
    entrada.dispose();
  };

  private buildDetectedObjects = (
    width: number,
    height: number,
    boxes: TypedArray,
    scores: TypedArray,
    indexes: ArrayLike<number>,
    classes: TypedArray,
  ): DetectedObject[] => {
    const objetos: DetectedObject[] = [];

    for (let i = 0; i < indexes.length; i++) {
      const idx = indexes[i];
      const bbox = [0, 0, 0, 0];
      for (let j = 0; j < 4; j++) bbox[j] = boxes[idx * 4 + j];

      const minY = bbox[0] * height;
      const minX = bbox[1] * width;
      const maxY = bbox[2] * height;
      const maxX = bbox[3] * width;

      objetos.push({
        bbox: [minX, minY, maxX - minX, maxY - minY],
        class: CLASSES[classes[idx] + 1]?.displayName ?? 'objeto',
        score: scores[idx],
      });
    }

    return objetos;
  };

  detect = async (img: tf.Tensor3D, maxNumBoxes = 20, minScore = 0.5): Promise<DetectedObject[]> => {
    // El grafo espera int32 (igual que devuelve decodeJpeg).
    const batched = tf.tidy(() => tf.expandDims(img.dtype === 'int32' ? img : img.toInt()));
    const height = batched.shape[1]!;
    const width = batched.shape[2]!;

    const resultado = (await this.model.executeAsync(batched)) as tf.Tensor[];
    const scoresTensor = resultado[0]; // [1, 1917, 90]
    const boxesTensor = resultado[1];  // [1, 1917, 1, 4]

    // máximo y clase por caja se calculan en GPU: antes era un bucle JS de
    // ~172.000 iteraciones y había que bajar 690 KB de scores a la CPU.
    const maxScoresTensor = tf.squeeze(scoresTensor.max(2));
    const clasesTensor = tf.squeeze(scoresTensor.argMax(2));
    const maxScores = maxScoresTensor.dataSync();
    const clases = clasesTensor.dataSync();
    tf.dispose([maxScoresTensor, clasesTensor]);

    const indexTensor = tf.tidy(() => {
      const boxes2 = tf.squeeze(boxesTensor) as tf.Tensor2D; // [1917, 4]
      return tf.image.nonMaxSuppression(
        boxes2,
        Array.from(maxScores),
        maxNumBoxes,
        minScore,
        minScore,
      );
    });
    const indexes = indexTensor.dataSync();
    indexTensor.dispose();

    const boxes = boxesTensor.dataSync();

    batched.dispose();
    tf.dispose(resultado);

    return this.buildDetectedObjects(width, height, boxes, maxScores, indexes, clases);
  };

  static async cargar(): Promise<ModeloLocal> {
    const grafo = await tf.loadGraphModel(
      bundleResourceIO(modelJson as tf.io.ModelJSON, pesos),
    );
    const predictor = new ModeloLocal(grafo);
    await predictor.calentar();
    return predictor;
  }
}

let promesaModelo: Promise<Predictor> | null = null;

const cargarModelo = async (): Promise<Predictor> => {
  await tf.ready();

  try {
    return await ModeloLocal.cargar();
  } catch (error) {
    // Respaldo por si el empaquetado falla en algún dispositivo/build.
    console.warn('⚠️ Modelo local no disponible, usando respaldo de red:', error);
    return await cocoSsd.load({ base: 'lite_mobilenet_v2' });
  }
};

/** Devuelve siempre el mismo modelo: se carga una sola vez por sesión. */
export const getModelo = (): Promise<Predictor> => {
  if (!promesaModelo) {
    promesaModelo = cargarModelo().catch((error) => {
      promesaModelo = null; // Permitir reintentar si falló.
      throw error;
    });
  }
  return promesaModelo;
};

/** Arranca la carga en segundo plano, sin bloquear la interfaz. */
export const precalentarIA = (): void => {
  getModelo().catch((error) => console.error('Error al precargar la IA:', error));
};
